import { randomBytes } from "node:crypto";
import { Prisma } from "@prisma/client";
import { clientIp } from "@/lib/client-ip";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { checkRateLimit } from "@/lib/rate-limit";
import { escapeTelegramHtml, notifyTelegramAdmins } from "@/lib/telegram";
import { schedulePushFlush } from "@/lib/push-server";
import { formatMinor } from "@/lib/format";
import { distributeRequest, requestWatchers } from "@/lib/crm-desk";
import { parseServiceOrderInput, priceServiceLines, serviceSlotLabel, visitStart } from "@/lib/service-order-rules";
import { loadPromoSettings, redeemPromo } from "@/lib/promo";
import { promoDiscountMinor, promoRefusalText, type PromoRefusal } from "@/lib/promo-rules";

class PromoError extends Error {
  constructor(readonly reason: PromoRefusal) { super(`PROMO_${reason}`); }
}

export const runtime = "nodejs";

const orderSelect = {
  id: true, paymentMethod: true, paymentStatus: true, subtotalMinor: true, discountMinor: true, totalMinor: true, currency: true,
  promoCode: true, address: true, visitDate: true, visitSlot: true, phone: true, note: true, createdAt: true,
  request: { select: { id: true, reference: true, status: true } },
  items: { select: { id: true, serviceId: true, name: true, unitPriceMinor: true, quantity: true } }
} satisfies Prisma.ServiceOrderSelect;

/** A service order from the services cart. Prices come from the database; the order is also a request in the CRM. */
export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) return Response.json({ error: "Buyurtma berish uchun hisobingizga kiring." }, { status: 401 });
  if (user.role !== "CUSTOMER") {
    return Response.json({ error: "Xodim yoki administrator hisobi bilan mijoz buyurtmasi berib bo‘lmaydi." }, { status: 403 });
  }
  if (!(await checkRateLimit("service-order", `${user.id}:${clientIp(request)}`, 10, 60 * 60 * 1000))) {
    return Response.json({ error: "Buyurtmalar juda ko‘p. Birozdan keyin urinib ko‘ring." }, { status: 429 });
  }
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "So‘rov JSON formatida bo‘lishi kerak." }, { status: 400 });
  }
  const parsed = parseServiceOrderInput(body);
  if (!parsed.ok) return Response.json({ error: parsed.error }, { status: 400 });
  const input = parsed.value;

  // The same checkout pressed twice (or retried after a network error) returns the first order.
  if (input.idempotencyKey) {
    const existing = await prisma.serviceOrder.findUnique({ where: { idempotencyKey: input.idempotencyKey }, select: { ...orderSelect, customerId: true } });
    if (existing) {
      if (existing.customerId !== user.id) return Response.json({ error: "Buyurtmani qayta yuboring." }, { status: 409 });
      const { customerId: _customerId, ...order } = existing;
      return Response.json({ order, repeated: true });
    }
  }

  const services = await prisma.service.findMany({
    where: { id: { in: input.lines.map((line) => line.serviceId) }, status: "PUBLISHED", availability: true },
    select: { id: true, name: true, startingPriceMinor: true }
  });
  const priced = priceServiceLines(input.lines, services);
  if (!priced.ok) return Response.json({ error: priced.error }, { status: 409 });
  const { lines, subtotalMinor } = priced.value;
  // First-purchase discount on the priced services only; recorded under the person's lock in the transaction.
  const promoSettings = input.promoCode ? await loadPromoSettings() : null;
  const discountMinor = promoSettings ? promoDiscountMinor(subtotalMinor, promoSettings) : 0;
  const totalMinor = subtotalMinor - discountMinor;

  const account = await prisma.user.findUnique({ where: { id: user.id }, select: { name: true } });
  const customerName = account?.name?.trim() || "Mijoz";
  const reference = `TS-${new Date().getUTCFullYear()}-${randomBytes(8).toString("hex").toUpperCase()}`;
  const lineText = lines.map((line) => `• ${line.name} × ${line.quantity}${line.unitPriceMinor !== null ? ` — ${formatMinor(line.unitPriceMinor * line.quantity, "UZS", "uz")}` : " — narx kelishiladi"}`);
  const description = [
    "Xizmatlar savatidan buyurtma:",
    ...lineText,
    `Jami (boshlang‘ich): ${formatMinor(totalMinor, "UZS", "uz")}`,
    `Sana: ${input.visitDate}, ${serviceSlotLabel[input.visitSlot]}`,
    `To‘lov: ${input.paymentMethod === "CASH" ? "naqd, mutaxassis kelganda" : "karta o‘tkazmasi"}`,
    discountMinor > 0 && `Chegirma (${input.promoCode}): −${formatMinor(discountMinor, "UZS", "uz")}`,
    input.note && `Izoh: ${input.note}`
  ].filter(Boolean).join("\n");

  try {
    const order = await prisma.$transaction(async (tx) => {
      if (promoSettings) {
        const redeemed = await redeemPromo(tx, { settings: promoSettings, scope: "SERVICE", code: input.promoCode, userId: user.id, orderRef: reference, amountMinor: discountMinor });
        if (!redeemed.ok) throw new PromoError(redeemed.reason);
      }
      const created = await tx.serviceRequest.create({
        data: {
          reference,
          customerId: user.id,
          name: customerName,
          phone: input.phone,
          location: input.address,
          serviceId: lines[0]?.serviceId ?? null,
          description,
          amountSom: Math.round(totalMinor / 100) || null,
          preferredContactTime: `${input.visitDate} ${serviceSlotLabel[input.visitSlot]}`,
          visitAt: visitStart(input.visitDate, input.visitSlot),
          history: { create: { toStatus: "NEW", actorId: user.id } }
        },
        select: { id: true, reference: true }
      });
      const saved = await tx.serviceOrder.create({
        data: {
          requestId: created.id,
          customerId: user.id,
          paymentMethod: input.paymentMethod,
          subtotalMinor,
          discountMinor,
          totalMinor,
          promoCode: discountMinor > 0 ? input.promoCode : null,
          address: input.address,
          latitude: input.latitude,
          longitude: input.longitude,
          visitDate: input.visitDate,
          visitSlot: input.visitSlot,
          phone: input.phone,
          note: input.note || null,
          termsAcceptedAt: new Date(),
          idempotencyKey: input.idempotencyKey,
          items: { create: lines.map((line) => ({ serviceId: line.serviceId, name: line.name, unitPriceMinor: line.unitPriceMinor, quantity: line.quantity })) }
        },
        select: orderSelect
      });
      await tx.portalConversation.create({
        data: {
          reference: created.reference,
          category: "SERVICE",
          sourceType: "SERVICE_REQUEST",
          sourceId: created.id,
          subject: `Xizmat buyurtmasi: ${lines.map((line) => line.name).join(", ").slice(0, 150)}`,
          customerName,
          customerPhone: input.phone,
          customerId: user.id,
          messages: { create: { sender: "CUSTOMER", body: `${description}\nManzil: ${input.address}` } }
        }
      });
      const watchers = await requestWatchers(tx);
      if (watchers.length > 0) {
        await tx.notification.createMany({
          data: watchers.map((userId) => ({
            userId,
            channel: "IN_APP",
            event: "SERVICE_REQUEST_RECEIVED",
            status: "DELIVERED",
            payload: { reference: created.reference, requestId: created.id, serviceOrderId: saved.id }
          }))
        });
      }
      await tx.auditLog.create({
        data: { actorId: user.id, action: "SERVICE_ORDER_CREATED", entity: "ServiceOrder", entityId: saved.id, metadata: { reference: created.reference, totalMinor, lines: lines.length } }
      });
      return saved;
    });
    schedulePushFlush();
    const assignee = await distributeRequest(order.request.id);
    await notifyTelegramAdmins([
      "<b>Yangi xizmat buyurtmasi</b>",
      `Raqam: <code>${escapeTelegramHtml(order.request.reference)}</code>`,
      `Mijoz: ${escapeTelegramHtml(customerName)} · ${escapeTelegramHtml(input.phone)}`,
      ...lineText.map(escapeTelegramHtml),
      `Jami (boshlang‘ich): ${escapeTelegramHtml(formatMinor(totalMinor, "UZS", "uz"))}`,
      `Manzil: ${escapeTelegramHtml(input.address)}`,
      `Sana: ${escapeTelegramHtml(`${input.visitDate}, ${serviceSlotLabel[input.visitSlot]}`)}`,
      `To‘lov: ${input.paymentMethod === "CASH" ? "naqd" : "karta o‘tkazmasi"}`,
      ...(assignee ? [`Mas’ul: <b>${escapeTelegramHtml(assignee.name)}</b>`] : []),
      "",
      `Javob: <code>/reply ${escapeTelegramHtml(order.request.reference)} matn</code>`
    ].join("\n"), order.request.reference);
    return Response.json({ order }, { status: 201 });
  } catch (error) {
    if (error instanceof PromoError) {
      return Response.json({ error: promoRefusalText[error.reason], code: "PROMO_REFUSED", reason: error.reason }, { status: 409 });
    }
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002" && input.idempotencyKey) {
      const existing = await prisma.serviceOrder.findFirst({ where: { idempotencyKey: input.idempotencyKey, customerId: user.id }, select: orderSelect });
      if (existing) return Response.json({ order: existing, repeated: true });
    }
    console.error("Service order failed", error);
    return Response.json({ error: "Buyurtmani saqlab bo‘lmadi. Qayta urinib ko‘ring." }, { status: 500 });
  }
}

/** The signed-in customer's service orders. */
export async function GET() {
  const user = await getCurrentUser();
  if (!user) return Response.json({ error: "Kirish talab qilinadi." }, { status: 401 });
  const orders = await prisma.serviceOrder.findMany({ where: { customerId: user.id }, select: orderSelect, orderBy: { createdAt: "desc" }, take: 50 });
  return Response.json({ orders }, { headers: { "Cache-Control": "no-store" } });
}
