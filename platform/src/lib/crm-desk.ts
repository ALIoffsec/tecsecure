/**
 * The CRM at work: who sees which requests, handing new ones out, passing unanswered ones on and reminding
 * about the next step. The rules themselves are in lib/crm-rules.ts. Also runs in the worker, so nothing
 * here may depend on a web request.
 */
import { Prisma, type RequestStatus } from "@prisma/client";
import { prisma } from "./prisma";
import {
  CLOSED, CRM_SETTINGS_KEY, addWorkingMinutes, crmPower, followsProject, overdueStep, parseCrmSettings, pickAssignee,
  type Candidate, type CrmPower, type CrmSettings, type PickReason
} from "./crm-rules";
import { escapeTelegramHtml, notifyStaffEvent, notifyStaffMember } from "./telegram";
import { formatDateTime } from "./format";

type Db = Prisma.TransactionClient | typeof prisma;
type Actor = { id: string; role: string; permissions: readonly string[] };
const closed = [...CLOSED] as RequestStatus[];
const strings = (value: unknown): string[] => Array.isArray(value) ? value.filter((item): item is string => typeof item === "string") : [];

/* ---------- Who sees what ---------- */

export async function loadCrmPower(actor: Actor): Promise<CrmPower> {
  const member = actor.role === "CUSTOMER" ? null : await prisma.crmMember.findUnique({ where: { userId: actor.id }, select: { role: true } });
  return crmPower(actor, member?.role);
}

/** The requests within this person's reach, as a database filter (the same rule as canSeeRequest). */
export function requestScope(power: CrmPower, me: string): Prisma.ServiceRequestWhereInput {
  if (power.scope === "ALL") return {};
  if (power.scope === "OWN") return { OR: [{ assigneeId: me }, { assigneeId: null }, { technicianId: me }] };
  if (power.scope === "JOBS") return { OR: [{ assigneeId: me }, { technicianId: me }] };
  return { id: { in: [] } };
}

/**
 * The conversations within this person's reach. The inbox stays open to every staff member, except those whose
 * CRM role keeps them to their own customers: a manager also sees the ones nobody has, a technician only theirs.
 */
export function conversationScope(power: CrmPower, me: string): Prisma.PortalConversationWhereInput {
  if (power.scope === "OWN") return { OR: [{ assigneeId: me }, { assigneeId: null }] };
  if (power.scope === "JOBS") return { assigneeId: me };
  return {};
}

/** Open conversations whose newest message staff have not read, within this person's reach. */
export async function unreadConversations(power: CrmPower, me: string): Promise<number> {
  const mine = power.scope === "OWN" ? Prisma.sql`AND ("assigneeId" = ${me} OR "assigneeId" IS NULL)` : power.scope === "JOBS" ? Prisma.sql`AND "assigneeId" = ${me}` : Prisma.empty;
  const rows = await prisma.$queryRaw<{ count: bigint }[]>`SELECT COUNT(*)::bigint AS count FROM "PortalConversation" WHERE status = 'OPEN' AND ("staffReadAt" IS NULL OR "lastMessageAt" > "staffReadAt") ${mine}`;
  return Number(rows[0]?.count ?? 0);
}

export async function loadCrmSettings(db: Db = prisma): Promise<CrmSettings> {
  return parseCrmSettings((await db.siteSetting.findUnique({ where: { key: CRM_SETTINGS_KEY }, select: { value: true } }))?.value);
}

/** Staff told about every new request: those who see all of them. Managers and technicians hear about their own. */
export async function requestWatchers(db: Db): Promise<string[]> {
  const people = await db.user.findMany({ where: { role: { in: ["FOUNDER", "ADMIN", "STAFF"] }, active: true, deletedAt: null }, select: { id: true, role: true, permissions: true, crmMember: { select: { role: true } } } });
  return people.filter(person => crmPower({ role: person.role, permissions: strings(person.permissions) }, person.crmMember?.role).scope === "ALL").map(person => person.id);
}

/* ---------- Distribution ---------- */

/** People who may be handed a request now, with how much open work each has. */
export async function loadCandidates(db: Db): Promise<(Candidate & { name: string })[]> {
  const members = await db.crmMember.findMany({
    where: { role: { in: ["HEAD", "MANAGER", "OPERATOR"] }, receives: true, user: { active: true, deletedAt: null, role: { in: ["STAFF", "ADMIN", "FOUNDER"] } } },
    include: { user: { select: { name: true, role: true, permissions: true } } }
  });
  const able = members.filter(member => crmPower({ role: member.user.role, permissions: strings(member.user.permissions) }, member.role).scope !== "NONE");
  if (!able.length) return [];
  const open = await db.serviceRequest.groupBy({ by: ["assigneeId"], where: { assigneeId: { in: able.map(member => member.userId) }, status: { notIn: closed } }, _count: { _all: true } });
  return able.map(member => ({
    id: member.userId, name: member.user.name, receives: member.receives, available: member.available, awayUntil: member.awayUntil, capacity: member.capacity,
    open: open.find(row => row.assigneeId === member.userId)?._count._all ?? 0,
    serviceIds: strings(member.serviceIds), regions: strings(member.regions), lastAssignedAt: member.lastAssignedAt
  }));
}

/** Puts a person in charge inside the caller's transaction: the request, its conversation and the person's turn. */
async function giveTo(tx: Prisma.TransactionClient, request: { id: string; status: RequestStatus; firstResponseAt: Date | null }, userId: string | null, settings: CrmSettings, now: Date, passed = false) {
  const waiting = userId !== null && request.status === "NEW" && !request.firstResponseAt && settings.replyMinutes > 0;
  await tx.serviceRequest.update({
    where: { id: request.id },
    data: {
      assigneeId: userId, assignedAt: now,
      ...(waiting ? { responseDueAt: addWorkingMinutes(now, settings.replyMinutes, settings), escalatedAt: null } : {}),
      ...(passed ? { reassignCount: { increment: 1 } } : {})
    }
  });
  await tx.portalConversation.updateMany({ where: { sourceType: "SERVICE_REQUEST", sourceId: request.id }, data: { assigneeId: userId } });
  if (userId) await tx.crmMember.updateMany({ where: { userId }, data: { lastAssignedAt: now } });
}

const requestForStaff = { id: true, reference: true, status: true, name: true, phone: true, city: true, location: true, serviceId: true, customerId: true, assigneeId: true, assignedAt: true, responseDueAt: true, firstResponseAt: true, reassignCount: true, service: { select: { name: true } } } as const;
type StaffRequest = Prisma.ServiceRequestGetPayload<{ select: typeof requestForStaff }>;

async function pickFor(tx: Prisma.TransactionClient, request: StaffRequest, settings: CrmSettings, now: Date, skip: string[] = []) {
  const candidates = await loadCandidates(tx);
  if (!candidates.length) return { any: false as const, picked: null };
  const previous = request.customerId && settings.sticky && !skip.length
    ? await tx.serviceRequest.findFirst({ where: { customerId: request.customerId, id: { not: request.id }, assigneeId: { not: null } }, orderBy: { createdAt: "desc" }, select: { assigneeId: true } })
    : null;
  const choice = pickAssignee(candidates, { serviceId: request.serviceId, place: [request.city, request.location].filter(Boolean).join(" ") || null, previousAssigneeId: previous?.assigneeId ?? null }, settings, now, skip);
  const person = choice && candidates.find(candidate => candidate.id === choice.id);
  return { any: true as const, picked: choice && person ? { ...choice, name: person.name } : null };
}

/** Two requests at the same moment take their turns one after the other. */
const lockTurn = (tx: Prisma.TransactionClient) => tx.$executeRaw`SELECT pg_advisory_xact_lock(726400127)`;

function assignedText(title: string, request: StaffRequest, dueAt: Date | null): string {
  return [
    `<b>${title}</b>`,
    `Raqam: <code>${escapeTelegramHtml(request.reference)}</code>`,
    `Mijoz: ${escapeTelegramHtml(request.name || "ismi yozilmagan")} · ${escapeTelegramHtml(request.phone)}`,
    request.service ? `Xizmat: ${escapeTelegramHtml(request.service.name)}` : "",
    dueAt ? `Birinchi javob muddati: <b>${formatDateTime(dueAt)}</b>` : ""
  ].filter(Boolean).join("\n");
}

/**
 * Hands a new request to the next person. Called right after the request is saved, in its own transaction: a
 * problem here never costs the customer their request (the worker tries again). Null when nobody could take it.
 */
export async function distributeRequest(id: string): Promise<{ id: string; name: string; reason: PickReason } | null> {
  try {
    const now = new Date();
    const result = await prisma.$transaction(async tx => {
      const settings = await loadCrmSettings(tx);
      if (!settings.auto) return null;
      await lockTurn(tx);
      const request = await tx.serviceRequest.findUnique({ where: { id }, select: requestForStaff });
      // Someone took it by hand, or it was handed out already.
      if (!request || request.assigneeId || request.assignedAt || closed.includes(request.status)) return null;
      const { any, picked } = await pickFor(tx, request, settings, now);
      if (!picked) {
        // There is a team but all are away or full: the deadline still runs, so the head hears about it.
        if (any && !request.responseDueAt && settings.replyMinutes > 0) await tx.serviceRequest.update({ where: { id }, data: { responseDueAt: addWorkingMinutes(now, settings.replyMinutes, settings) } });
        return null;
      }
      await giveTo(tx, request, picked.id, settings, now);
      await tx.auditLog.create({ data: { actorId: null, action: "REQUEST_AUTO_ASSIGNED", entity: "ServiceRequest", entityId: id, metadata: { assigneeId: picked.id, reason: picked.reason } } });
      const saved = await tx.serviceRequest.findUniqueOrThrow({ where: { id }, select: { responseDueAt: true } });
      return { picked, request, dueAt: saved.responseDueAt };
    });
    if (!result) return null;
    await notifyStaffMember(result.picked.id, assignedText("🆕 Sizga yangi ariza biriktirildi", result.request, result.dueAt), `r_${id}`);
    return result.picked;
  } catch (error) {
    console.error("Request distribution failed", error instanceof Error ? error.message : "UnknownError");
    return null;
  }
}

/** A staff member hands a request over by hand (rights are checked by the caller). False when someone was quicker. */
export async function handOverRequest(actorId: string, id: string, from: string | null, to: string | null): Promise<boolean> {
  const now = new Date();
  const request = await prisma.$transaction(async tx => {
    const settings = await loadCrmSettings(tx);
    await tx.$queryRaw`SELECT id FROM "ServiceRequest" WHERE id = ${id} FOR UPDATE`;
    const current = await tx.serviceRequest.findUnique({ where: { id }, select: requestForStaff });
    if (!current || current.assigneeId !== from) return null;
    await giveTo(tx, current, to, settings, now);
    await tx.auditLog.create({ data: { actorId, action: "REQUEST_ASSIGNED", entity: "ServiceRequest", entityId: id, metadata: { from, assigneeId: to } } });
    return tx.serviceRequest.findUniqueOrThrow({ where: { id }, select: requestForStaff });
  });
  if (!request) return false;
  if (to && to !== actorId) await notifyStaffMember(to, assignedText("📌 Sizga ariza topshirildi", request, request.status === "NEW" && !request.firstResponseAt ? request.responseDueAt : null), `r_${id}`);
  return true;
}

/** Notes that staff answered the customer: the first reply's deadline is met (only the first one counts). */
export async function markFirstResponse(db: Db, requestId: string, now = new Date()): Promise<void> {
  await db.serviceRequest.updateMany({ where: { id: requestId, firstResponseAt: null, createdAt: { lte: now } }, data: { firstResponseAt: now } });
}

/** A project's quote or work moves the request it grew from along, inside the caller's transaction. */
export async function followProject(tx: Prisma.TransactionClient, projectId: string, to: RequestStatus, actorId: string, amountSom?: number | null): Promise<void> {
  const project = await tx.project.findUnique({ where: { id: projectId }, select: { request: { select: { id: true, status: true } } } });
  const request = project?.request;
  if (!request) return;
  if (amountSom) await tx.serviceRequest.update({ where: { id: request.id }, data: { amountSom } });
  if (!followsProject(request.status, to)) return;
  const now = new Date();
  const moved = await tx.serviceRequest.updateMany({ where: { id: request.id, status: request.status }, data: { status: to, stageChangedAt: now } });
  if (!moved.count) return;
  await markFirstResponse(tx, request.id, now);
  if (to === "COMPLETED") await closeTasks(tx, request.id, now);
  await tx.requestStatusHistory.create({ data: { requestId: request.id, fromStatus: request.status, toStatus: to, actorId } });
}

/** A closed request needs no next step. */
export async function closeTasks(tx: Prisma.TransactionClient, requestId: string, now = new Date()): Promise<void> {
  await tx.crmTask.updateMany({ where: { requestId, doneAt: null }, data: { doneAt: now } });
}

/* ---------- The worker's round ---------- */

/** Everyone who should hear that a request is left without an answer: CRM heads (the admins' group is told as well). */
async function heads(): Promise<string[]> {
  return (await prisma.crmMember.findMany({ where: { role: "HEAD", user: { active: true, deletedAt: null } }, select: { userId: true } })).map(row => row.userId);
}

async function handleOverdue(id: string): Promise<void> {
  const now = new Date();
  const result = await prisma.$transaction(async tx => {
    const settings = await loadCrmSettings(tx);
    await lockTurn(tx);
    await tx.$queryRaw`SELECT id FROM "ServiceRequest" WHERE id = ${id} FOR UPDATE`;
    const request = await tx.serviceRequest.findUnique({ where: { id }, select: { ...requestForStaff, escalatedAt: true, assignee: { select: { name: true } } } });
    if (!request || request.status !== "NEW" || request.firstResponseAt || request.escalatedAt || !request.responseDueAt || request.responseDueAt > now) return null;
    const { picked } = await pickFor(tx, request, settings, now, request.assigneeId ? [request.assigneeId] : []);
    if (picked && overdueStep(request, settings, true) === "PASS") {
      await giveTo(tx, request, picked.id, settings, now, true);
      await tx.auditLog.create({ data: { actorId: null, action: "REQUEST_PASSED_ON", entity: "ServiceRequest", entityId: id, metadata: { from: request.assigneeId, assigneeId: picked.id } } });
      const saved = await tx.serviceRequest.findUniqueOrThrow({ where: { id }, select: { responseDueAt: true } });
      return { kind: "PASS" as const, request, picked, dueAt: saved.responseDueAt };
    }
    await tx.serviceRequest.update({ where: { id }, data: { escalatedAt: now } });
    return { kind: "HEAD" as const, request };
  });
  if (!result) return;
  const { request } = result;
  if (result.kind === "PASS") {
    await notifyStaffMember(result.picked.id, assignedText("🔁 Javobsiz qolgan ariza sizga o‘tdi", request, result.dueAt), `r_${id}`);
    if (request.assigneeId) await notifyStaffMember(request.assigneeId, `<b>Ariza boshqa xodimga o‘tdi</b>\nRaqam: <code>${escapeTelegramHtml(request.reference)}</code>\nSabab: birinchi javob muddati o‘tdi.`, `r_${id}`);
    return;
  }
  const text = `${assignedText("⏰ Ariza javobsiz qolmoqda", request, request.responseDueAt)}\nMas’ul: ${escapeTelegramHtml(request.assignee?.name ?? "biriktirilmagan")}`;
  await Promise.all([...(await heads()).map(userId => notifyStaffMember(userId, text, `r_${id}`)), notifyStaffEvent(text, `r_${id}`)]);
}

const taskName: Record<string, string> = { CALL: "Qo‘ng‘iroq", VISIT: "Borish", QUOTE: "Taklif tayyorlash", MESSAGE: "Xabar yozish", OTHER: "Vazifa" };

/** One round: requests still without a person, unanswered ones past their deadline, and steps whose time has come. */
export async function runCrmRound(): Promise<void> {
  const now = new Date();
  const settings = await loadCrmSettings();
  if (settings.auto && await prisma.crmMember.count({ where: { receives: true, role: { not: "TECHNICIAN" } } })) {
    const waiting = await prisma.serviceRequest.findMany({
      where: { status: "NEW", assigneeId: null, assignedAt: null, createdAt: { gte: new Date(now.getTime() - 3 * 24 * 60 * 60 * 1000) } },
      orderBy: { createdAt: "asc" }, take: 20, select: { id: true }
    });
    for (const request of waiting) await distributeRequest(request.id);
  }
  if (settings.replyMinutes > 0) {
    const overdue = await prisma.serviceRequest.findMany({ where: { status: "NEW", firstResponseAt: null, escalatedAt: null, responseDueAt: { lte: now } }, orderBy: { responseDueAt: "asc" }, take: 20, select: { id: true } });
    for (const request of overdue) {
      try { await handleOverdue(request.id); } catch (error) { console.error("Overdue request check failed", error instanceof Error ? error.message : "UnknownError"); }
    }
  }
  const due = await prisma.crmTask.findMany({
    where: { doneAt: null, remindedAt: null, dueAt: { lte: now } }, orderBy: { dueAt: "asc" }, take: 30,
    select: { id: true, kind: true, title: true, assigneeId: true, requestId: true, request: { select: { reference: true, name: true, phone: true } } }
  });
  for (const task of due) {
    // Marked first, so a second worker or a slow send never reminds twice.
    const claimed = await prisma.crmTask.updateMany({ where: { id: task.id, remindedAt: null }, data: { remindedAt: now } });
    if (!claimed.count || !task.assigneeId) continue;
    await notifyStaffMember(task.assigneeId, `<b>🔔 ${taskName[task.kind] ?? taskName.OTHER}: ${escapeTelegramHtml(task.title)}</b>\n${escapeTelegramHtml(task.request.name || "Mijoz")} · ${escapeTelegramHtml(task.request.phone)}\nAriza: <code>${escapeTelegramHtml(task.request.reference)}</code>`, `r_${task.requestId}`);
  }
}
