import { z } from "zod";
import { isResponse, requireModuleApi } from "@/lib/auth";
import { canAssign } from "@/lib/assignment";
import { prisma } from "@/lib/prisma";
import { checkRateLimit } from "@/lib/rate-limit";

export const runtime = "nodejs";
const schema = z.object({ assigneeId: z.string().min(1).max(64).nullable() });

/** Puts a staff member in charge of a request (or nobody). REQUESTS module; the assignee must be able to open requests. */
export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const actor = await requireModuleApi("REQUESTS");
  if (isResponse(actor)) return actor;
  if (!(await checkRateLimit("request-assign", actor.id, 120, 60 * 60 * 1000))) return Response.json({ error: "Urinishlar limiti oshdi. Keyinroq urinib ko‘ring." }, { status: 429 });
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return Response.json({ error: "So‘rov noto‘g‘ri." }, { status: 400 });
  const { id } = await params;
  const target = parsed.data.assigneeId ? await prisma.user.findUnique({ where: { id: parsed.data.assigneeId }, select: { id: true, role: true, active: true, deletedAt: true, permissions: true } }) : null;
  if (parsed.data.assigneeId && !target) return Response.json({ error: "Xodim topilmadi." }, { status: 404 });
  const person = target ? { ...target, permissions: Array.isArray(target.permissions) ? target.permissions.filter((item): item is string => typeof item === "string") : [] } : null;
  if (!canAssign({ ...actor, active: true }, person, "request")) return Response.json({ error: "Bu xodimga arizani biriktirib bo‘lmaydi." }, { status: 403 });
  const updated = await prisma.serviceRequest.updateMany({ where: { id }, data: { assigneeId: person?.id ?? null } });
  if (!updated.count) return Response.json({ error: "Ariza topilmadi." }, { status: 404 });
  await prisma.auditLog.create({ data: { actorId: actor.id, action: "REQUEST_ASSIGNED", entity: "ServiceRequest", entityId: id, metadata: { assigneeId: person?.id ?? null } } });
  return Response.json({ ok: true });
}
