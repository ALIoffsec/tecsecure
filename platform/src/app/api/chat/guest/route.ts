import { randomBytes } from "node:crypto";
import { z } from "zod";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { rateLimit, tooManyAttempts } from "@/lib/rate-limit";
import { clientIp } from "@/lib/client-ip";
import { normalizePhone } from "@/lib/phone";
import { siteOrigin } from "@/lib/site-origin";
import { escapeTelegramHtml, notifyTelegramAdmins } from "@/lib/telegram";
import { schedulePushFlush } from "@/lib/push-server";
import { chatHelperOn, scheduleChatAgent } from "@/lib/ai-chat";
import { AI_SENDER, CUSTOMER_SENDER, MESSAGE_MAX, afterMessage, unreadForCustomer } from "@/lib/conversations";
import { GUEST_LIMITS, GUEST_NAME, guestCookie, guestKeyFrom, hashGuestKey, newGuestKey, sameSiteWrite } from "@/lib/guest-chat";

export const runtime = "nodejs";

const HOUR = 60 * 60 * 1000;
const PRIVATE = { "Cache-Control": "private, no-store" };
const json = (body: unknown, status = 200, extra: Record<string, string> = {}) => Response.json(body, { status, headers: { ...PRIVATE, ...extra } });
const secure = () => siteOrigin().startsWith("https://");

const sendSchema = z.object({ message: z.string().trim().min(1).max(MESSAGE_MAX), id: z.string().max(40).optional() });
const patchSchema = z.object({ id: z.string().max(40), phone: z.string().max(40).optional(), read: z.literal(true).optional() });

/** The guest's own conversation: found by the cookie key's hash, never by id alone, and only while it has no account. */
async function ownConversation(request: Request, id?: string) {
  const key = guestKeyFrom(request.headers.get("cookie"));
  if (!key) return null;
  return prisma.portalConversation.findFirst({
    where: { guestKeyHash: hashGuestKey(key), customerId: null, ...(id ? { id } : {}) },
    orderBy: { createdAt: "desc" },
    select: { id: true, reference: true, status: true, customerPhone: true, customerReadAt: true }
  });
}

/** Signed-in people do not use the guest chat. */
async function signedIn() {
  return Boolean(await getCurrentUser());
}

/**
 * GET: the guest's conversation. `?after=<ISO time>` returns only newer messages (the open chat polls with it);
 * `?scope=count` only the number of unread staff replies.
 */
export async function GET(request: Request) {
  if (!guestKeyFrom(request.headers.get("cookie"))) return json({ conversation: null, unread: 0, assistant: await chatHelperOn() });
  const query = new URL(request.url).searchParams;
  const conversation = await ownConversation(request, query.get("id") ?? undefined);
  if (!conversation) return query.get("id") ? json({ error: "Suhbat topilmadi." }, 404) : json({ conversation: null, unread: 0, assistant: await chatHelperOn() });
  const afterRaw = query.get("after");
  const after = afterRaw && !Number.isNaN(Date.parse(afterRaw)) ? new Date(afterRaw) : null;
  const messages = await prisma.portalMessage.findMany({
    where: { conversationId: conversation.id, ...(after ? { createdAt: { gt: after } } : {}) },
    orderBy: { createdAt: "asc" },
    take: 200,
    select: { id: true, sender: true, body: true, mediaId: true, createdAt: true }
  });
  const unread = unreadForCustomer(messages, conversation.customerReadAt);
  if (query.get("scope") === "count") return json({ unread });
  return json({
    unread,
    ...(after ? {} : { assistant: await chatHelperOn() }),
    conversation: {
      id: conversation.id, status: conversation.status, hasPhone: Boolean(conversation.customerPhone),
      messages: messages.map(message => ({ id: message.id, fromStaff: message.sender !== CUSTOMER_SENDER, ai: message.sender === AI_SENDER, body: message.body, mediaId: message.mediaId, createdAt: message.createdAt }))
    }
  });
}

/** POST: a guest message. The first one makes the key, the conversation and the cookie. */
export async function POST(request: Request) {
  if (!sameSiteWrite(request.headers, siteOrigin())) return json({ error: "Ruxsat yo‘q." }, 403);
  if (await signedIn()) return json({ error: "Hisobingizdagi chatdan yozing." }, 409);
  const parsed = sendSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return json({ error: "Xabar 1–3000 belgi bo‘lishi kerak." }, 400);
  const ip = clientIp(request);
  const ipLimit = await rateLimit("guest-chat-message-ip", ip, GUEST_LIMITS.messagesPerIpHour, HOUR);
  if (!ipLimit.ok) return tooManyAttempts(ipLimit.retryAfterSeconds);

  const existing = await ownConversation(request, parsed.data.id);
  if (parsed.data.id && !existing) return json({ error: "Suhbat topilmadi." }, 404);
  const body = parsed.data.message;

  if (existing) {
    const keyLimit = await rateLimit("guest-chat-message-key", existing.id, GUEST_LIMITS.messagesPerKeyHour, HOUR);
    if (!keyLimit.ok) return tooManyAttempts(keyLimit.retryAfterSeconds);
    const message = await prisma.$transaction(async (tx) => {
      const created = await tx.portalMessage.create({ data: { conversationId: existing.id, sender: CUSTOMER_SENDER, body }, select: { id: true, createdAt: true } });
      await tx.portalConversation.update({ where: { id: existing.id }, data: afterMessage(CUSTOMER_SENDER) });
      return created;
    });
    await notifyTelegramAdmins(`<b>💬 Mehmon yozdi</b> · <code>${escapeTelegramHtml(existing.reference)}</code>${existing.customerPhone ? `\nTelefon (tasdiqlanmagan): ${escapeTelegramHtml(existing.customerPhone)}` : ""}\n\n${escapeTelegramHtml(body)}\n\nJavob: <code>/reply ${escapeTelegramHtml(existing.reference)} matn</code>`, existing.reference);
    scheduleChatAgent(existing.id);
    return json({ id: existing.id, message: { id: message.id, createdAt: message.createdAt } }, 201);
  }

  const newLimit = await rateLimit("guest-chat-new-ip", ip, GUEST_LIMITS.newPerIpHour, HOUR);
  if (!newLimit.ok) return tooManyAttempts(newLimit.retryAfterSeconds);
  const key = newGuestKey();
  const reference = `MSG-${new Date().getUTCFullYear()}-${randomBytes(8).toString("hex").toUpperCase()}`;
  const created = await prisma.$transaction(async (tx) => {
    const conversation = await tx.portalConversation.create({
      data: {
        reference, category: "MESSAGE", sourceType: "GUEST_CHAT", sourceId: reference, subject: "Saytdagi chat (mehmon)",
        customerName: GUEST_NAME, guestKeyHash: hashGuestKey(key),
        messages: { create: { sender: CUSTOMER_SENDER, body } }
      },
      select: { id: true, messages: { select: { id: true, createdAt: true } } }
    });
    const staff = await tx.user.findMany({ where: { role: { in: ["FOUNDER", "ADMIN", "STAFF"] }, active: true }, select: { id: true } });
    if (staff.length) {
      schedulePushFlush();
      await tx.notification.createMany({ data: staff.map(person => ({ userId: person.id, channel: "IN_APP", event: "CUSTOMER_MESSAGE_RECEIVED", status: "DELIVERED", payload: { reference, conversationId: conversation.id } })) });
    }
    return conversation;
  });
  await notifyTelegramAdmins([
    "<b>Saytdagi chat: yangi mehmon</b>",
    `Murojaat: <code>${escapeTelegramHtml(reference)}</code>`,
    "",
    escapeTelegramHtml(body),
    "",
    `Javob: <code>/reply ${escapeTelegramHtml(reference)} matn</code>`
  ].join("\n"), reference);
  scheduleChatAgent(created.id);
  return json({ id: created.id, message: created.messages[0] }, 201, { "Set-Cookie": guestCookie(key, secure()) });
}

/** PATCH: the guest leaves a phone number for the answer (unverified, never tied to an account) or marks replies read. */
export async function PATCH(request: Request) {
  if (!sameSiteWrite(request.headers, siteOrigin())) return json({ error: "Ruxsat yo‘q." }, 403);
  const parsed = patchSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return json({ error: "So‘rov noto‘g‘ri." }, 400);
  const conversation = await ownConversation(request, parsed.data.id);
  if (!conversation) return json({ error: "Suhbat topilmadi." }, 404);
  if (parsed.data.phone !== undefined) {
    const phone = normalizePhone(parsed.data.phone);
    if (!phone) return json({ error: "Telefon raqami noto‘g‘ri." }, 400);
    const limit = await rateLimit("guest-chat-phone", conversation.id, 5, HOUR);
    if (!limit.ok) return tooManyAttempts(limit.retryAfterSeconds);
    await prisma.portalConversation.update({ where: { id: conversation.id }, data: { customerPhone: phone } });
    await notifyTelegramAdmins(`<b>📞 Mehmon raqam qoldirdi</b> · <code>${escapeTelegramHtml(conversation.reference)}</code>\n${escapeTelegramHtml(phone)} (tasdiqlanmagan)`, conversation.reference);
  }
  if (parsed.data.read) await prisma.portalConversation.update({ where: { id: conversation.id }, data: { customerReadAt: new Date() } });
  return json({ ok: true });
}
