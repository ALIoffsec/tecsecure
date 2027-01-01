import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { CLOSED, TASK_KINDS, canSeeRequest, crmPower } from "@/lib/crm-rules";
import { reachableRequest, requestMissing, requireCrm } from "@/lib/crm-api";

export const runtime = "nodejs";
const schema = z.object({ requestId: z.string().min(1).max(64), kind: z.enum(TASK_KINDS), title: z.string().trim().min(2).max(200), dueAt: z.string().datetime(), assigneeId: z.string().min(1).max(64).optional() });

/** Plans the next step on a request. By default it is for the one planning it; the person must be able to open the request. */
export async function POST(request: Request) {
  const crm = await requireCrm("crm-task");
  if (crm instanceof Response) return crm;
  const { actor, power } = crm;
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return Response.json({ error: "Vazifa nomi va vaqtini kiriting." }, { status: 400 });
  const { requestId, kind, title, assigneeId } = parsed.data;
  const target = await reachableRequest(power, actor.id, requestId);
  if (!target) return requestMissing();
  if (CLOSED.includes(target.status)) return Response.json({ error: "Yopilgan arizaga vazifa qo‘shib bo‘lmaydi." }, { status: 409 });
  const dueAt = new Date(parsed.data.dueAt);
  if (dueAt.getTime() > Date.now() + 2 * 365 * 24 * 60 * 60 * 1000) return Response.json({ error: "Vazifa nomi va vaqtini kiriting." }, { status: 400 });
  if (assigneeId && assigneeId !== actor.id) {
    const person = await prisma.user.findUnique({ where: { id: assigneeId }, select: { role: true, active: true, deletedAt: true, permissions: true, crmMember: { select: { role: true } } } });
    const permissions = Array.isArray(person?.permissions) ? person.permissions.filter((item): item is string => typeof item === "string") : [];
    if (!person?.active || person.deletedAt || !canSeeRequest(crmPower({ role: person.role, permissions }, person.crmMember?.role), assigneeId, target)) return Response.json({ error: "Bu xodim arizani ko‘rmaydi: avval arizani unga biriktiring." }, { status: 403 });
  }
  const task = await prisma.crmTask.create({ data: { requestId, kind, title, dueAt, assigneeId: assigneeId ?? actor.id, createdById: actor.id }, select: { id: true } });
  return Response.json({ task }, { status: 201 });
}
