/**
 * What the CRM pages read: the working day, the board and list, one request and the team's results. Every
 * query starts from requestScope, so a page can never show a request the person's role does not reach.
 */
import type { Prisma, RequestStatus } from "@prisma/client";
import { prisma } from "./prisma";
import { stageOf, type PipelineStage } from "./crm";
import { CLOSED, attentionOf, crmPower, dayStart, forecast, funnel, isPresent, winRate, type Attention, type CrmPower, type CrmSettings } from "./crm-rules";
import { loadCrmSettings, requestScope } from "./crm-desk";

const DAY = 24 * 60 * 60 * 1000;
const closed = [...CLOSED] as RequestStatus[];
const strings = (value: unknown): string[] => Array.isArray(value) ? value.filter((item): item is string => typeof item === "string") : [];
const iso = (date: Date | null) => date?.toISOString() ?? null;

export type CrmTaskView = { id: string; kind: string; title: string; dueAt: string; doneAt: string | null; result: string | null; assignee: string | null; assigneeId: string | null };
export type CrmCard = {
  id: string; reference: string; status: RequestStatus; name: string; phone: string; service: string | null; place: string | null; createdAt: string; customerId: string | null;
  assignee: { id: string; name: string } | null; technician: { id: string; name: string } | null;
  amountSom: number | null; high: boolean; source: string; lostReason: string | null;
  responseDueAt: string | null; firstResponseAt: string | null; visitAt: string | null;
  nextTask: { kind: string; title: string; dueAt: string } | null; attention: Attention[];
};

const cardSelect = {
  id: true, reference: true, status: true, name: true, phone: true, city: true, location: true, createdAt: true, customerId: true, amountSom: true, priority: true, source: true, lostReason: true,
  responseDueAt: true, firstResponseAt: true, stageChangedAt: true, visitAt: true,
  service: { select: { name: true } }, assignee: { select: { id: true, name: true } }, technician: { select: { id: true, name: true } },
  tasks: { where: { doneAt: null }, orderBy: { dueAt: "asc" }, take: 1, select: { kind: true, title: true, dueAt: true } }
} satisfies Prisma.ServiceRequestSelect;

function toCard(row: Prisma.ServiceRequestGetPayload<{ select: typeof cardSelect }>, power: CrmPower, now: Date, stuckDays: number): CrmCard {
  const next = row.tasks[0] ?? null;
  return {
    id: row.id, reference: row.reference, status: row.status, name: row.name, phone: row.phone, service: row.service?.name ?? null, place: row.city || row.location || null,
    createdAt: row.createdAt.toISOString(), customerId: row.customerId, assignee: row.assignee, technician: row.technician,
    amountSom: power.money ? row.amountSom : null, high: row.priority === "HIGH", source: row.source, lostReason: row.lostReason,
    responseDueAt: iso(row.responseDueAt), firstResponseAt: iso(row.firstResponseAt), visitAt: iso(row.visitAt),
    nextTask: next && { kind: next.kind, title: next.title, dueAt: next.dueAt.toISOString() },
    attention: attentionOf({ ...row, nextTaskAt: next?.dueAt ?? null }, now, stuckDays)
  };
}

/** The database side of attentionOf, for filters and counts. */
function attentionWhere(kind: Attention, now: Date, stuckDays: number): Prisma.ServiceRequestWhereInput {
  const since = new Date(now.getTime() - stuckDays * DAY);
  switch (kind) {
    case "LATE": return { status: "NEW", firstResponseAt: null, responseDueAt: { lte: now } };
    case "TASK_LATE": return { status: { notIn: closed }, tasks: { some: { doneAt: null, dueAt: { lte: now } } } };
    case "NO_TASK": return { status: { notIn: ["NEW", ...closed] }, tasks: { none: { doneAt: null } } };
    case "STUCK": return { status: { notIn: closed }, OR: [{ stageChangedAt: { lt: since } }, { stageChangedAt: null, createdAt: { lt: since } }] };
  }
}

/* ---------- The board and the list ---------- */

export type CrmView = "board" | "list";
export type CrmFilter = { view: CrmView; q: string; who: string; service: string; attention: Attention | ""; state: "open" | "won" | "lost" | "all"; page: number };
export const PAGE_SIZE = 50;
const BOARD_LIMIT = 300;
const one = (value: unknown) => typeof value === "string" ? value.trim().slice(0, 80) : "";

/** The filter from the address; anything unknown is dropped. */
export function readCrmFilter(params: Record<string, string | string[] | undefined>): CrmFilter {
  const attention = one(params.attention), state = one(params.state), who = one(params.who), service = one(params.service);
  return {
    view: params.view === "list" ? "list" : "board", q: one(params.q),
    who: /^[a-z0-9]{1,40}$/i.test(who) ? who : "", service: /^[A-Za-z0-9_-]{1,40}$/.test(service) ? service : "",
    attention: (["LATE", "TASK_LATE", "NO_TASK", "STUCK"] as const).find(kind => kind === attention) ?? "",
    state: (["won", "lost", "all"] as const).find(item => item === state) ?? "open",
    page: Math.max(1, Math.min(1000, Number.parseInt(one(params.page), 10) || 1))
  };
}

export async function crmRequests(power: CrmPower, me: string, filter: CrmFilter): Promise<{ cards: CrmCard[]; total: number; settings: CrmSettings }> {
  const settings = await loadCrmSettings();
  const now = new Date();
  const q = filter.q;
  const and: Prisma.ServiceRequestWhereInput[] = [requestScope(power, me)];
  if (filter.view === "board") and.push({ status: { notIn: ["REJECTED", "CANCELLED"] } }, { OR: [{ status: { not: "COMPLETED" } }, { updatedAt: { gte: new Date(now.getTime() - 30 * DAY) } }] });
  else if (filter.state === "open") and.push({ status: { notIn: closed } });
  else if (filter.state === "won") and.push({ status: "COMPLETED" });
  else if (filter.state === "lost") and.push({ status: { in: ["REJECTED", "CANCELLED"] } });
  if (filter.who === "mine") and.push({ OR: [{ assigneeId: me }, { technicianId: me }] });
  else if (filter.who === "free") and.push({ assigneeId: null });
  else if (filter.who) and.push({ OR: [{ assigneeId: filter.who }, { technicianId: filter.who }] });
  if (filter.service) and.push({ serviceId: filter.service });
  if (filter.attention) and.push(attentionWhere(filter.attention, now, settings.stuckDays));
  if (q) and.push({ OR: [{ reference: { contains: q, mode: "insensitive" } }, { name: { contains: q, mode: "insensitive" } }, { phone: { contains: q } }, { email: { contains: q, mode: "insensitive" } }, { organizationName: { contains: q, mode: "insensitive" } }, { city: { contains: q, mode: "insensitive" } }] });
  const where = { AND: and };
  const [rows, total] = await Promise.all([
    prisma.serviceRequest.findMany({ where, select: cardSelect, orderBy: [{ createdAt: "desc" }, { id: "desc" }], take: filter.view === "board" ? BOARD_LIMIT : PAGE_SIZE, skip: filter.view === "board" ? 0 : (filter.page - 1) * PAGE_SIZE }),
    prisma.serviceRequest.count({ where })
  ]);
  return { cards: rows.map(row => toCard(row, power, now, settings.stuckDays)), total, settings };
}

/** People a request can be given to, and services, for the menus. */
export async function crmChoices() {
  const [people, services] = await Promise.all([
    prisma.user.findMany({ where: { role: { in: ["STAFF", "ADMIN", "FOUNDER"] }, active: true, deletedAt: null }, orderBy: { name: "asc" }, take: 200, select: { id: true, name: true, role: true, permissions: true, crmMember: { select: { role: true, available: true, awayUntil: true } } } }),
    prisma.service.findMany({ where: { status: "PUBLISHED" }, orderBy: [{ sortOrder: "asc" }, { name: "asc" }], take: 200, select: { id: true, name: true } })
  ]);
  const now = new Date();
  const able = people.filter(person => crmPower({ role: person.role, permissions: strings(person.permissions) }, person.crmMember?.role).scope !== "NONE");
  return {
    people: able.map(person => ({ id: person.id, name: person.name, role: person.crmMember?.role ?? null, present: person.crmMember ? isPresent(person.crmMember, now) : true })),
    services
  };
}
export type CrmChoices = Awaited<ReturnType<typeof crmChoices>>;

/* ---------- The working day ---------- */

export type CrmDay = {
  team: boolean; waiting: CrmCard[]; tasks: (CrmTaskView & { request: { id: string; reference: string; name: string; phone: string } })[]; visits: CrmCard[]; noTask: CrmCard[]; stuck: CrmCard[];
  counts: { waiting: number; tasks: number; noTask: number; stuck: number }; me: { role: string | null; present: boolean; awayUntil: string | null; member: boolean };
};

/** What to do now: requests waiting for a first reply, steps due today, today's visits, and what slipped. */
export async function crmDay(power: CrmPower, me: string, team: boolean): Promise<CrmDay> {
  const now = new Date();
  const settings = await loadCrmSettings();
  const tomorrow = new Date(dayStart(now).getTime() + DAY);
  const mine: Prisma.ServiceRequestWhereInput = team && power.scope === "ALL" ? {} : { OR: [{ assigneeId: me }, { technicianId: me }, ...(power.take ? [{ assigneeId: null, status: "NEW" as const }] : [])] };
  const find = (where: Prisma.ServiceRequestWhereInput, orderBy: Prisma.ServiceRequestOrderByWithRelationInput[], take = 15) =>
    prisma.serviceRequest.findMany({ where: { AND: [requestScope(power, me), mine, where] }, select: cardSelect, orderBy, take });
  const count = (where: Prisma.ServiceRequestWhereInput) => prisma.serviceRequest.count({ where: { AND: [requestScope(power, me), mine, where] } });
  const waiting: Prisma.ServiceRequestWhereInput = { status: "NEW", firstResponseAt: null };
  const noTask = attentionWhere("NO_TASK", now, settings.stuckDays), stuck = attentionWhere("STUCK", now, settings.stuckDays);
  const taskWhere: Prisma.CrmTaskWhereInput = { doneAt: null, dueAt: { lt: tomorrow }, ...(team && power.scope === "ALL" ? {} : { assigneeId: me }), request: requestScope(power, me) };
  const jobs = power.scope !== "JOBS";
  const [waitingRows, tasks, visits, noTaskRows, stuckRows, waitingCount, taskCount, noTaskCount, stuckCount, member] = await Promise.all([
    jobs ? find(waiting, [{ responseDueAt: { sort: "asc", nulls: "last" } }, { createdAt: "asc" }]) : [],
    prisma.crmTask.findMany({ where: taskWhere, orderBy: { dueAt: "asc" }, take: 40, select: { id: true, kind: true, title: true, dueAt: true, doneAt: true, result: true, assigneeId: true, assignee: { select: { name: true } }, request: { select: { id: true, reference: true, name: true, phone: true } } } }),
    find({ status: { notIn: closed }, visitAt: { gte: dayStart(now), lt: tomorrow } }, [{ visitAt: "asc" }], 30),
    jobs ? find(noTask, [{ updatedAt: "asc" }], 10) : [],
    jobs ? find(stuck, [{ updatedAt: "asc" }], 10) : [],
    jobs ? count(waiting) : 0, prisma.crmTask.count({ where: taskWhere }), jobs ? count(noTask) : 0, jobs ? count(stuck) : 0,
    prisma.crmMember.findUnique({ where: { userId: me }, select: { role: true, available: true, awayUntil: true } })
  ]);
  const cards = (rows: typeof waitingRows) => rows.map(row => toCard(row, power, now, settings.stuckDays));
  return {
    team: team && power.scope === "ALL", waiting: cards(waitingRows), visits: cards(visits), noTask: cards(noTaskRows), stuck: cards(stuckRows),
    tasks: tasks.map(task => ({ id: task.id, kind: task.kind, title: task.title, dueAt: task.dueAt.toISOString(), doneAt: null, result: task.result, assignee: task.assignee?.name ?? null, assigneeId: task.assigneeId, request: task.request })),
    counts: { waiting: waitingCount, tasks: taskCount, noTask: noTaskCount, stuck: stuckCount },
    me: { role: member?.role ?? null, member: Boolean(member), present: member ? isPresent(member, now) : true, awayUntil: member?.awayUntil && member.awayUntil > now ? member.awayUntil.toISOString() : null }
  };
}

/* ---------- One request ---------- */

export async function crmRequest(power: CrmPower, me: string, id: string) {
  const row = await prisma.serviceRequest.findFirst({
    where: { AND: [{ id }, requestScope(power, me)] },
    select: {
      ...cardSelect, tasks: { orderBy: [{ doneAt: { sort: "desc", nulls: "first" } }, { dueAt: "asc" }], take: 100, select: { id: true, kind: true, title: true, dueAt: true, doneAt: true, result: true, assigneeId: true, assignee: { select: { name: true } } } },
      serviceId: true, email: true, organizationName: true, description: true, budgetRange: true, preferredContactTime: true, assignedAt: true, reassignCount: true,
      customer: { select: { id: true, name: true, email: true, phone: true } },
      serviceOrder: { select: { id: true, paymentMethod: true, paymentStatus: true, subtotalMinor: true, discountMinor: true, totalMinor: true, currency: true, promoCode: true, visitDate: true, visitSlot: true, latitude: true, longitude: true, items: { select: { id: true, name: true, unitPriceMinor: true, quantity: true } } } },
      project: { select: { id: true, reference: true, status: true, quotations: { orderBy: { version: "desc" }, take: 1, select: { number: true, status: true, currency: true, items: { select: { quantity: true, unitPriceMinor: true, discountMinor: true } } } } } },
      history: { orderBy: { createdAt: "desc" }, take: 100, select: { id: true, fromStatus: true, toStatus: true, note: true, createdAt: true, actor: { select: { name: true, role: true } } } }
    }
  });
  if (!row) return null;
  const now = new Date();
  const [settings, conversation, earlier] = await Promise.all([
    loadCrmSettings(),
    prisma.portalConversation.findUnique({ where: { sourceType_sourceId: { sourceType: "SERVICE_REQUEST", sourceId: id } }, select: { id: true } }),
    row.customerId || row.phone ? prisma.serviceRequest.count({ where: { AND: [requestScope(power, me), { id: { not: id } }, row.customerId ? { customerId: row.customerId } : { phone: row.phone }] } }) : 0
  ]);
  const open = row.tasks.filter(task => !task.doneAt).sort((a, b) => a.dueAt.getTime() - b.dueAt.getTime());
  const quote = power.money ? row.project?.quotations[0] ?? null : null;
  return {
    card: toCard({ ...row, tasks: open.slice(0, 1) }, power, now, settings.stuckDays),
    serviceId: row.serviceId, email: row.email, organization: row.organizationName, description: row.description, city: row.city, location: row.location, budget: row.budgetRange, contactTime: row.preferredContactTime,
    customer: row.customer, serviceOrder: row.serviceOrder, conversationId: conversation?.id ?? null, earlier, passes: row.reassignCount,
    project: row.project && { id: row.project.id, reference: row.project.reference, status: row.project.status },
    quote: quote && { number: quote.number, status: quote.status, currency: quote.currency, totalMinor: quote.items.reduce((sum, item) => sum + item.quantity * item.unitPriceMinor - item.discountMinor, 0) },
    tasks: row.tasks.map(task => ({ id: task.id, kind: task.kind, title: task.title, dueAt: task.dueAt.toISOString(), doneAt: iso(task.doneAt), result: task.result, assigneeId: task.assigneeId, assignee: task.assignee?.name ?? null })) as CrmTaskView[],
    history: row.history.map(item => ({ id: item.id, from: item.fromStatus, to: item.toStatus, note: item.note, at: item.createdAt.toISOString(), actor: item.actor?.name ?? null, byCustomer: item.actor?.role === "CUSTOMER" }))
  };
}
export type CrmRequestView = NonNullable<Awaited<ReturnType<typeof crmRequest>>>;

/* ---------- The team ---------- */

export const PERIODS = [7, 30, 90] as const;
type ResultRow = { assigneeId: string | null; received: bigint; won: bigint; lost: bigint; timed: bigint; intime: bigint; median: number | null; income: bigint | null };

/** Each person's load now and results for the period, and where requests come from and get lost. */
export async function crmTeam(days: number) {
  const now = new Date();
  const since = new Date(dayStart(now).getTime() - (days - 1) * DAY);
  const settings = await loadCrmSettings();
  const [members, results, load, lateTasks, furthest, losses, sources, sums] = await Promise.all([
    prisma.crmMember.findMany({ where: { user: { active: true, deletedAt: null } }, select: { userId: true, role: true, receives: true, available: true, awayUntil: true, capacity: true, user: { select: { name: true } } } }),
    prisma.$queryRaw<ResultRow[]>`
      SELECT "assigneeId", COUNT(*)::bigint AS received,
        COUNT(*) FILTER (WHERE status IN ('APPROVED', 'IN_PROGRESS', 'COMPLETED'))::bigint AS won,
        COUNT(*) FILTER (WHERE status IN ('REJECTED', 'CANCELLED'))::bigint AS lost,
        COUNT(*) FILTER (WHERE "responseDueAt" IS NOT NULL AND ("firstResponseAt" IS NOT NULL OR "responseDueAt" <= ${now}))::bigint AS timed,
        COUNT(*) FILTER (WHERE "firstResponseAt" <= "responseDueAt")::bigint AS intime,
        (PERCENTILE_CONT(0.5) WITHIN GROUP (ORDER BY EXTRACT(EPOCH FROM "firstResponseAt" - "createdAt")::float8 / 60) FILTER (WHERE "firstResponseAt" IS NOT NULL))::float8 AS median,
        SUM("amountSom"::bigint) FILTER (WHERE status IN ('APPROVED', 'IN_PROGRESS', 'COMPLETED'))::bigint AS income
      FROM "ServiceRequest" WHERE "createdAt" >= ${since} GROUP BY "assigneeId"`,
    prisma.serviceRequest.groupBy({ by: ["assigneeId"], where: { status: { notIn: closed } }, _count: { _all: true } }),
    prisma.crmTask.groupBy({ by: ["assigneeId"], where: { doneAt: null, dueAt: { lte: now } }, _count: { _all: true } }),
    prisma.$queryRaw<{ level: number; count: bigint }[]>`
      SELECT level, COUNT(*)::bigint AS count FROM (
        SELECT r.id, MAX(CASE h."toStatus" WHEN 'COMPLETED' THEN 5 WHEN 'IN_PROGRESS' THEN 4 WHEN 'APPROVED' THEN 3 WHEN 'QUOTATION_SENT' THEN 2
          WHEN 'UNDER_REVIEW' THEN 1 WHEN 'CONTACTED' THEN 1 WHEN 'INSPECTION_REQUIRED' THEN 1 ELSE 0 END)::int AS level
        FROM "ServiceRequest" r JOIN "RequestStatusHistory" h ON h."requestId" = r.id WHERE r."createdAt" >= ${since} GROUP BY r.id
      ) AS reached GROUP BY level`,
    prisma.serviceRequest.groupBy({ by: ["lostReason"], where: { createdAt: { gte: since }, status: { in: ["REJECTED", "CANCELLED"] } }, _count: { _all: true } }),
    prisma.serviceRequest.groupBy({ by: ["source"], where: { createdAt: { gte: since } }, _count: { _all: true } }),
    prisma.serviceRequest.groupBy({ by: ["status"], where: { status: { notIn: closed } }, _sum: { amountSom: true }, _count: { _all: true, amountSom: true } })
  ]);
  const names = new Map(members.map(member => [member.userId, member.user.name]));
  const others = [...new Set([...results, ...load].map(row => row.assigneeId).filter((id): id is string => id !== null && !names.has(id)))];
  if (others.length) for (const user of await prisma.user.findMany({ where: { id: { in: others } }, select: { id: true, name: true } })) names.set(user.id, user.name);
  const people = [...names].map(([id, name]) => {
    const member = members.find(item => item.userId === id), result = results.find(row => row.assigneeId === id);
    const won = Number(result?.won ?? 0), lost = Number(result?.lost ?? 0), timed = Number(result?.timed ?? 0);
    return {
      id, name, role: member?.role ?? null, receives: member?.receives ?? false, present: member ? isPresent(member, now) : true, capacity: member?.capacity ?? 0,
      open: load.find(row => row.assigneeId === id)?._count._all ?? 0, lateTasks: lateTasks.find(row => row.assigneeId === id)?._count._all ?? 0,
      received: Number(result?.received ?? 0), won, lost, rate: winRate(won, lost), inTime: timed ? Math.round(Number(result?.intime ?? 0) / timed * 100) : null,
      medianMinutes: result?.median == null ? null : Math.round(result.median), income: Number(result?.income ?? 0)
    };
  }).sort((a, b) => b.open - a.open || b.received - a.received || a.name.localeCompare(b.name));
  const byStage: Partial<Record<PipelineStage, number>> = {};
  for (const row of sums) { const stage = stageOf(row.status); if (stage) byStage[stage] = (byStage[stage] ?? 0) + (row._sum.amountSom ?? 0); }
  const total = (key: "received" | "won" | "lost") => results.reduce((sum, row) => sum + Number(row[key]), 0);
  return {
    days, people, free: load.find(row => row.assigneeId === null)?._count._all ?? 0,
    totals: { received: total("received"), won: total("won"), lost: total("lost"), rate: winRate(total("won"), total("lost")) },
    funnel: funnel(Object.fromEntries(furthest.map(row => [row.level, Number(row.count)]))),
    losses: losses.map(row => ({ reason: row.lostReason, count: row._count._all })).sort((a, b) => b.count - a.count),
    sources: sources.map(row => ({ source: row.source, count: row._count._all })).sort((a, b) => b.count - a.count),
    money: { open: Object.values(byStage).reduce((sum, value) => sum + value, 0), expected: forecast(byStage, settings.chances), priced: sums.reduce((sum, row) => sum + row._count.amountSom, 0), openCount: sums.reduce((sum, row) => sum + row._count._all, 0) }
  };
}
export type CrmTeamView = Awaited<ReturnType<typeof crmTeam>>;

/** Everyone on the staff with their CRM role, for the settings page. */
export async function crmStaff() {
  const people = await prisma.user.findMany({ where: { role: { in: ["STAFF", "ADMIN", "FOUNDER"] }, active: true, deletedAt: null }, orderBy: { name: "asc" }, take: 200, select: { id: true, name: true, role: true, permissions: true, telegramChatId: true, crmMember: true } });
  return people.map(person => ({
    id: person.id, name: person.name, admin: person.role !== "STAFF", canOpen: person.role !== "STAFF" || strings(person.permissions).includes("REQUESTS"), telegram: Boolean(person.telegramChatId),
    member: person.crmMember && { role: person.crmMember.role, receives: person.crmMember.receives, available: isPresent(person.crmMember, new Date()), capacity: person.crmMember.capacity, serviceIds: strings(person.crmMember.serviceIds), regions: strings(person.crmMember.regions) }
  }));
}
export type CrmStaffRow = Awaited<ReturnType<typeof crmStaff>>[number];
