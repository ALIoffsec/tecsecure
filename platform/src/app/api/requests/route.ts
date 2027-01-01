import { clientIp } from "@/lib/client-ip";
import { randomBytes } from "node:crypto";
import { getCurrentUser, requireModuleApi } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { checkRateLimit } from "@/lib/rate-limit";
import { escapeTelegramHtml, notifyTelegramAdmins } from "@/lib/telegram";
import { distributeRequest, loadCrmPower, requestScope, requestWatchers } from "@/lib/crm-desk";
import { INTERNAL_REQUEST_FIELDS } from "@/lib/crm";
import { requestSchema } from "@/lib/validation";
import { schedulePushFlush } from "@/lib/push-server";

export const runtime = "nodejs";

export async function POST(request: Request) {
  const ip = clientIp(request);
  if (!(await checkRateLimit("service-request", ip, 6, 60 * 60 * 1000))) {
    return Response.json({ error: "Ariza yuborish limiti oshdi. Keyinroq urinib ko‘ring." }, { status: 429 });
  }
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "So‘rov JSON formatida bo‘lishi kerak." }, { status: 400 });
  }
  const parsed = requestSchema.safeParse(body);
  if (!parsed.success) {
    return Response.json({ error: "Ariza ma’lumotlarini tekshiring.", details: parsed.error.flatten() }, { status: 400 });
  }

  try {
    const user = await getCurrentUser();
    if (user && user.role !== "CUSTOMER") {
      return Response.json({ error: "Xodim yoki administrator hisobi bilan mijoz arizasi yuborib bo‘lmaydi." }, { status: 403 });
    }
    let serviceName = "Umumiy so‘rov";
    if (parsed.data.serviceId) {
      const service = await prisma.service.findFirst({
        where: { id: parsed.data.serviceId, status: "PUBLISHED", availability: true },
        select: { id: true, name: true }
      });
      if (!service) return Response.json({ error: "Tanlangan xizmat mavjud emas." }, { status: 400 });
      serviceName = service.name;
    }
    const reference = `TS-${new Date().getUTCFullYear()}-${randomBytes(8).toString("hex").toUpperCase()}`;
    const record = await prisma.$transaction(async (tx) => {
      const created = await tx.serviceRequest.create({
        data: {
          reference,
          customerId: user?.id,
          name: parsed.data.name,
          phone: parsed.data.phone,
          email: parsed.data.email || null,
          organizationName: parsed.data.organizationName || null,
          city: parsed.data.city || null,
          location: parsed.data.location || null,
          serviceId: parsed.data.serviceId || null,
          description: parsed.data.description,
          budgetRange: parsed.data.budgetRange || null,
          preferredContactTime: parsed.data.preferredContactTime || null,
          history: { create: { toStatus: "NEW", actorId: user?.id ?? null } }
        },
        select: { id: true, reference: true, status: true, createdAt: true }
      });
      const details = [
        parsed.data.description,
        parsed.data.organizationName && `Tashkilot: ${parsed.data.organizationName}`,
        parsed.data.city && `Shahar: ${parsed.data.city}`,
        parsed.data.location && `Manzil: ${parsed.data.location}`,
        parsed.data.budgetRange && `Byudjet: ${parsed.data.budgetRange}`,
        parsed.data.preferredContactTime && `Bog‘lanish vaqti: ${parsed.data.preferredContactTime}`
      ].filter(Boolean).join("\n");
      await tx.portalConversation.create({
        data: {
          reference: created.reference,
          category: "SERVICE",
          sourceType: "SERVICE_REQUEST",
          sourceId: created.id,
          subject: parsed.data.serviceId ? `Xizmat: ${serviceName}` : "Yangi murojaat",
          customerName: parsed.data.name,
          customerPhone: parsed.data.phone,
          customerId: user?.id,
          messages: { create: { sender: "CUSTOMER", body: details } }
        }
      });
      const watchers = await requestWatchers(tx);
      if (watchers.length > 0) {
        schedulePushFlush();
        await tx.notification.createMany({
          data: watchers.map((userId) => ({
            userId,
            channel: "IN_APP",
            event: "SERVICE_REQUEST_RECEIVED",
            status: "DELIVERED",
            payload: { reference: created.reference, requestId: created.id }
          }))
        });
      }
      return created;
    });
    const assignee = await distributeRequest(record.id);
    const telegramBody = [
      "<b>Yangi xizmat murojaati</b>",
      `Raqam: <code>${escapeTelegramHtml(record.reference)}</code>`,
      `Ism: ${escapeTelegramHtml(parsed.data.name)}`,
      `Telefon: ${escapeTelegramHtml(parsed.data.phone)}`,
      parsed.data.email ? `Email: ${escapeTelegramHtml(parsed.data.email)}` : "",
      `Xizmat: ${escapeTelegramHtml(serviceName)}`,
      `Tafsilot: ${escapeTelegramHtml(parsed.data.description)}`,
      assignee ? `Mas’ul: <b>${escapeTelegramHtml(assignee.name)}</b>` : "",
      "",
      `Javob: <code>/reply ${escapeTelegramHtml(record.reference)} matn</code>`
    ].filter(Boolean).join("\n");
    await notifyTelegramAdmins(telegramBody, record.reference);
    return Response.json({ request: record }, { status: 201 });
  } catch (error) {
    console.error("Service request submission failed", error);
    return Response.json({ error: "Arizani saqlab bo‘lmadi. Iltimos, qayta urinib ko‘ring." }, { status: 500 });
  }
}

export async function GET(request: Request) {
  const user = await getCurrentUser();
  if (!user) return Response.json({ error: "Kirish talab qilinadi." }, { status: 401 });
  if (user.role !== "CUSTOMER") {
    const authorized = await requireModuleApi("REQUESTS");
    if (authorized instanceof Response) return authorized;
  }
  if (user.role === "CUSTOMER") {
    const requests = await prisma.serviceRequest.findMany({
      where: { customerId: user.id },
      omit: INTERNAL_REQUEST_FIELDS,
      include: { service: { select: { name: true } }, serviceOrder: { select: { id: true, paymentMethod: true, paymentStatus: true, subtotalMinor: true, discountMinor: true, totalMinor: true, currency: true, promoCode: true, visitDate: true, visitSlot: true, items: { select: { id: true, name: true, unitPriceMinor: true, quantity: true } } } }, history: { orderBy: { createdAt: "asc" } } },
      orderBy: { createdAt: "desc" }
    });
    return Response.json({ requests });
  }
  const cursor = new URL(request.url).searchParams.get("cursor");
  if (cursor && !/^[a-zA-Z0-9_-]{1,100}$/.test(cursor)) {
    return Response.json({ error: "Arizalar sahifasi noto‘g‘ri." }, { status: 400 });
  }
  const power = await loadCrmPower(user);
  const page = await prisma.serviceRequest.findMany({
    where: requestScope(power, user.id),
    ...(power.money ? {} : { omit: { amountSom: true } }),
    include: {
      service: { select: { name: true } },
      customer: { select: { id: true, name: true, email: true, phone: true } },
      project: { select: { id: true, reference: true } },
      serviceOrder: { select: { id: true, paymentMethod: true, paymentStatus: true, subtotalMinor: true, discountMinor: true, totalMinor: true, currency: true, promoCode: true, visitDate: true, visitSlot: true, items: { select: { id: true, name: true, unitPriceMinor: true, quantity: true } } } },
      history: { include: { actor: { select: { name: true, email: true } } }, orderBy: { createdAt: "asc" } }
    },
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
    take: 101
  });
  const requests = page.slice(0, 100);
  return Response.json({
    requests,
    nextCursor: page.length > 100 ? requests[requests.length - 1]?.id ?? null : null
  }, { headers: { "Cache-Control": "no-store" } });
}
