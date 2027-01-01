import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { AMOUNT_MAX, CRM_SOURCES, crmPower } from "@/lib/crm-rules";
import { notAllowed, reachableRequest, requestMissing, requireCrm } from "@/lib/crm-api";
import { escapeTelegramHtml, notifyStaffMember } from "@/lib/telegram";
import { formatDateTime } from "@/lib/format";

export const runtime = "nodejs";

const schema = z.object({
  amountSom: z.number().int().min(0).max(AMOUNT_MAX).nullable().optional(),
  high: z.boolean().optional(),
  source: z.enum(CRM_SOURCES).optional(),
  technicianId: z.string().min(1).max(64).nullable().optional(),
  visitAt: z.string().datetime().nullable().optional()
}).strict().refine(value => Object.keys(value).length > 0);

/** The CRM's own fields on a request: expected sum, priority, source, who goes to the site and when. */
export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const crm = await requireCrm("crm-request-edit");
  if (crm instanceof Response) return crm;
  const { actor, power } = crm;
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return Response.json({ error: "So‘rov noto‘g‘ri." }, { status: 400 });
  const { id } = await params;
  const current = await reachableRequest(power, actor.id, id);
  if (!current) return requestMissing();
  const input = parsed.data;
  // Technicians work with what they are given; a manager edits their own requests, not free ones.
  if (power.scope === "JOBS" || (power.scope === "OWN" && current.assigneeId !== actor.id)) return notAllowed();
  if (input.amountSom !== undefined && !power.money) return notAllowed();
  if (input.technicianId) {
    const person = await prisma.user.findUnique({ where: { id: input.technicianId }, select: { role: true, active: true, deletedAt: true, permissions: true, crmMember: { select: { role: true } } } });
    const permissions = Array.isArray(person?.permissions) ? person.permissions.filter((item): item is string => typeof item === "string") : [];
    if (!person?.active || person.deletedAt || crmPower({ role: person.role, permissions }, person.crmMember?.role).scope === "NONE") return Response.json({ error: "Bu xodimga arizani biriktirib bo‘lmaydi." }, { status: 403 });
  }
  const updated = await prisma.$transaction(async tx => {
    const row = await tx.serviceRequest.update({
      where: { id },
      data: {
        ...(input.amountSom !== undefined ? { amountSom: input.amountSom || null } : {}), ...(input.high !== undefined ? { priority: input.high ? "HIGH" : "NORMAL" } : {}), ...(input.source ? { source: input.source } : {}),
        ...(input.technicianId !== undefined ? { technicianId: input.technicianId } : {}), ...(input.visitAt !== undefined ? { visitAt: input.visitAt ? new Date(input.visitAt) : null } : {})
      },
      select: { reference: true, name: true, phone: true, city: true, location: true, technicianId: true, visitAt: true }
    });
    await tx.auditLog.create({ data: { actorId: actor.id, action: "REQUEST_CRM_UPDATED", entity: "ServiceRequest", entityId: id, metadata: input } });
    return row;
  });
  if (updated.technicianId && updated.technicianId !== actor.id && (input.visitAt || (input.technicianId && input.technicianId !== current.technicianId))) {
    await notifyStaffMember(updated.technicianId, [
      "<b>🛠 Sizga joyiga borish topshirildi</b>", `Ariza: <code>${escapeTelegramHtml(updated.reference)}</code>`, `Mijoz: ${escapeTelegramHtml(updated.name || "ismi yozilmagan")} · ${escapeTelegramHtml(updated.phone)}`,
      updated.city || updated.location ? `Manzil: ${escapeTelegramHtml([updated.city, updated.location].filter(Boolean).join(", "))}` : "", updated.visitAt ? `Vaqti: <b>${formatDateTime(updated.visitAt)}</b>` : ""
    ].filter(Boolean).join("\n"), `r_${id}`);
  }
  return Response.json({ ok: true });
}
