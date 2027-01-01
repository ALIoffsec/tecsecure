import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { notAllowed, reachableRequest, requestMissing, requireCrm } from "@/lib/crm-api";
import { markFirstResponse } from "@/lib/crm-desk";

export const runtime = "nodejs";
const schema = z.union([
  z.object({ done: z.literal(true), result: z.string().trim().max(500).optional() }).strict(),
  z.object({ dueAt: z.string().datetime() }).strict()
]);

/** Finishes a step with its result, or moves it to another time. One's own step, or any for those who hand work out. */
export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const crm = await requireCrm("crm-task");
  if (crm instanceof Response) return crm;
  const { actor, power } = crm;
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return Response.json({ error: "So‘rov noto‘g‘ri." }, { status: 400 });
  const task = await prisma.crmTask.findUnique({ where: { id: (await params).id }, select: { id: true, kind: true, requestId: true, assigneeId: true, createdById: true } });
  const target = task && await reachableRequest(power, actor.id, task.requestId);
  if (!task || !target) return requestMissing();
  if (!power.assign && task.assigneeId !== actor.id && task.createdById !== actor.id && target.assigneeId !== actor.id) return notAllowed();
  if ("dueAt" in parsed.data) {
    const moved = await prisma.crmTask.updateMany({ where: { id: task.id, doneAt: null }, data: { dueAt: new Date(parsed.data.dueAt), remindedAt: null } });
    return moved.count ? Response.json({ ok: true }) : Response.json({ error: "Vazifa allaqachon bajarilgan." }, { status: 409 });
  }
  const done = await prisma.crmTask.updateMany({ where: { id: task.id, doneAt: null }, data: { doneAt: new Date(), result: parsed.data.result || null } });
  if (!done.count) return Response.json({ error: "Vazifa allaqachon bajarilgan." }, { status: 409 });
  // A finished call or message is the first reply, if there was none yet.
  if (task.kind === "CALL" || task.kind === "MESSAGE") await markFirstResponse(prisma, task.requestId);
  return Response.json({ ok: true });
}
