import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { notAllowed, requireCrm } from "@/lib/crm-api";

export const runtime = "nodejs";
const schema = z.object({ userId: z.string().min(1).max(64).optional(), present: z.boolean(), until: z.string().datetime().nullable().optional() });

/** "At work" or "away" (until a time, or until switched back): one's own, or anyone's for those who lead the team. */
export async function PATCH(request: Request) {
  const crm = await requireCrm("crm-presence");
  if (crm instanceof Response) return crm;
  const { actor, power } = crm;
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return Response.json({ error: "So‘rov noto‘g‘ri." }, { status: 400 });
  const userId = parsed.data.userId ?? actor.id;
  if (userId !== actor.id && !power.team) return notAllowed();
  const until = !parsed.data.present && parsed.data.until ? new Date(parsed.data.until) : null;
  const saved = await prisma.crmMember.updateMany({ where: { userId }, data: { available: parsed.data.present, awayUntil: until } });
  if (!saved.count) return Response.json({ error: "Bu xodimga hali CRM roli berilmagan." }, { status: 404 });
  await prisma.auditLog.create({ data: { actorId: actor.id, action: "CRM_PRESENCE_CHANGED", entity: "CrmMember", entityId: userId, metadata: { present: parsed.data.present, until: until?.toISOString() ?? null } } });
  return Response.json({ ok: true });
}
