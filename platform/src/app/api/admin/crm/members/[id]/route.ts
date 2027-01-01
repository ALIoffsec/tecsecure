import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { CRM_ROLES } from "@/lib/crm-rules";
import { notAllowed, requireCrm } from "@/lib/crm-api";

export const runtime = "nodejs";
const schema = z.object({
  /** Null takes the role away: the person sees requests as before roles existed. */
  role: z.enum(CRM_ROLES).nullable(),
  receives: z.boolean().default(true),
  capacity: z.number().int().min(0).max(500).default(0),
  serviceIds: z.array(z.string().regex(/^[A-Za-z0-9_-]{1,40}$/)).max(100).default([]),
  regions: z.array(z.string().trim().min(2).max(60)).max(30).default([])
});

/** Gives a staff member their CRM role and what they take. Founders and admins only. */
export async function PUT(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const crm = await requireCrm("crm-members");
  if (crm instanceof Response) return crm;
  if (!crm.power.settings) return notAllowed();
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return Response.json({ error: "So‘rov noto‘g‘ri." }, { status: 400 });
  const { id } = await params;
  const person = await prisma.user.findFirst({ where: { id, role: { in: ["STAFF", "ADMIN", "FOUNDER"] }, active: true, deletedAt: null }, select: { id: true } });
  if (!person) return Response.json({ error: "Xodim topilmadi." }, { status: 404 });
  const { role, ...rest } = parsed.data;
  const audit = prisma.auditLog.create({ data: { actorId: crm.actor.id, action: "CRM_ROLE_CHANGED", entity: "CrmMember", entityId: id, metadata: parsed.data } });
  if (role === null) await prisma.$transaction([prisma.crmMember.deleteMany({ where: { userId: id } }), audit]);
  // A technician does the visits; new requests are never handed to them.
  else {
    const data = { role, ...rest, receives: role !== "TECHNICIAN" && rest.receives };
    await prisma.$transaction([prisma.crmMember.upsert({ where: { userId: id }, create: { userId: id, ...data }, update: data }), audit]);
  }
  return Response.json({ ok: true });
}
