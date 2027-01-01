import { randomBytes } from "node:crypto";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { AMOUNT_MAX, CRM_SOURCES } from "@/lib/crm-rules";
import { notAllowed, requireCrm } from "@/lib/crm-api";
import { distributeRequest, handOverRequest } from "@/lib/crm-desk";
import { escapeTelegramHtml, notifyStaffEvent } from "@/lib/telegram";

export const runtime = "nodejs";

const schema = z.object({
  name: z.string().trim().min(2).max(100),
  phone: z.string().trim().min(7).max(30).refine(value => /^\+?[\d ()-]+$/.test(value) && value.replace(/\D/g, "").length >= 7 && value.replace(/\D/g, "").length <= 15),
  serviceId: z.string().regex(/^[A-Za-z0-9_-]{1,40}$/).nullable().optional(),
  city: z.string().trim().max(100).optional(),
  location: z.string().trim().max(500).optional(),
  description: z.string().trim().min(3).max(5000),
  source: z.enum(CRM_SOURCES),
  amountSom: z.number().int().min(0).max(AMOUNT_MAX).nullable().optional(),
  high: z.boolean().optional(),
  /** AUTO hands it out by the rules, MINE keeps it with the one who wrote it down. */
  give: z.enum(["AUTO", "MINE"])
});

/**
 * Staff write down a request that came by phone, in person or from a social network. It joins the same board
 * and rules as the site's. An account is never matched by name or phone, so the request stays a guest's.
 */
export async function POST(request: Request) {
  const crm = await requireCrm("crm-request-new");
  if (crm instanceof Response) return crm;
  const { actor, power } = crm;
  if (!power.create) return notAllowed();
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return Response.json({ error: "Ism, telefon va tafsilotni to‘g‘ri to‘ldiring." }, { status: 400 });
  const input = parsed.data;
  if (input.serviceId && !(await prisma.service.findUnique({ where: { id: input.serviceId }, select: { id: true } }))) return Response.json({ error: "Tanlangan xizmat mavjud emas." }, { status: 400 });
  const reference = `TS-${new Date().getUTCFullYear()}-${randomBytes(8).toString("hex").toUpperCase()}`;
  const created = await prisma.$transaction(async tx => {
    const row = await tx.serviceRequest.create({
      data: {
        reference, name: input.name, phone: input.phone, serviceId: input.serviceId || null, city: input.city || null, location: input.location || null, description: input.description,
        source: input.source, priority: input.high ? "HIGH" : "NORMAL", amountSom: power.money ? input.amountSom || null : null,
        // The customer was already spoken to, so there is no first reply to wait for.
        firstResponseAt: new Date(),
        history: { create: { toStatus: "NEW", actorId: actor.id } }
      },
      select: { id: true, reference: true }
    });
    await tx.auditLog.create({ data: { actorId: actor.id, action: "REQUEST_CREATED_BY_STAFF", entity: "ServiceRequest", entityId: row.id, metadata: { source: input.source } } });
    return row;
  });
  const given = input.give === "MINE" ? (await handOverRequest(actor.id, created.id, null, actor.id)) ? { id: actor.id, name: actor.name } : null : await distributeRequest(created.id);
  if (!given) await notifyStaffEvent(`<b>Yangi ariza (${escapeTelegramHtml(actor.name)} yozdi), mas’ul yo‘q</b>\nRaqam: <code>${escapeTelegramHtml(created.reference)}</code>`, `r_${created.id}`);
  return Response.json({ id: created.id, assignee: given && { name: given.name } }, { status: 201 });
}
