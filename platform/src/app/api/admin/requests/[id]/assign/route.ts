import { z } from "zod";
import { canAssign } from "@/lib/assignment";
import { prisma } from "@/lib/prisma";
import { canHandOver } from "@/lib/crm-rules";
import { notAllowed, reachableRequest, requestMissing, requireCrm } from "@/lib/crm-api";
import { handOverRequest } from "@/lib/crm-desk";

export const runtime = "nodejs";
const schema = z.object({ assigneeId: z.string().min(1).max(64).nullable() });

/** Puts a staff member in charge of a request (or nobody), as far as the CRM role allows; the assignee must be able to open requests. */
export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const crm = await requireCrm("request-assign");
  if (crm instanceof Response) return crm;
  const { actor, power } = crm;
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return Response.json({ error: "So‘rov noto‘g‘ri." }, { status: 400 });
  const { id } = await params;
  const current = await reachableRequest(power, actor.id, id);
  if (!current) return requestMissing();
  const to = parsed.data.assigneeId;
  if (current.assigneeId === to) return Response.json({ ok: true });
  if (!canHandOver(power, actor.id, current.assigneeId, to)) return notAllowed();
  const target = to ? await prisma.user.findUnique({ where: { id: to }, select: { id: true, role: true, active: true, deletedAt: true, permissions: true } }) : null;
  if (to && !target) return Response.json({ error: "Xodim topilmadi." }, { status: 404 });
  const person = target ? { ...target, permissions: Array.isArray(target.permissions) ? target.permissions.filter((item): item is string => typeof item === "string") : [] } : null;
  if (!canAssign({ ...actor, active: true }, person, "request")) return Response.json({ error: "Bu xodimga arizani biriktirib bo‘lmaydi." }, { status: 403 });
  if (!(await handOverRequest(actor.id, id, current.assigneeId, to))) return Response.json({ error: "Mas’ul allaqachon o‘zgargan. Sahifani yangilang." }, { status: 409 });
  return Response.json({ ok: true });
}
