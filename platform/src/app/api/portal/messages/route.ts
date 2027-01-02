import { randomBytes } from "node:crypto";
import { getCurrentUser } from "@/lib/auth";
import { checkRateLimit } from "@/lib/rate-limit";
import { escapeTelegramHtml, notifyTelegramAdmins } from "@/lib/telegram";
import { prisma } from "@/lib/prisma";
import { z } from "zod";
import { chatHelperOn, scheduleChatAgent } from "@/lib/ai-chat";
import { AI_SENDER, unreadForCustomer } from "@/lib/conversations";
import { schedulePushFlush } from "@/lib/push-server";
import { claimable, clearGuestCookie, guestKeyFrom, hashGuestKey } from "@/lib/guest-chat";
import { siteOrigin } from "@/lib/site-origin";

export const runtime = "nodejs";

const messageSchema = z.object({
  message: z.string().trim().min(1).max(3000)
});

/**
 * The help panel's view: the customer's own latest conversations (text only) and how many staff replies are
 * unread. `?scope=count` answers just the number. Guests and staff get an empty answer.
 */
/**
 * A customer who chatted as a guest on this browser takes the guest conversation into their account (only one
 * nobody owns yet, matched by the cookie key's hash); the hash is wiped and the cookie cleared.
 */
async function claimGuestChat(request: Request, userId: string, userName: string): Promise<boolean> {
  const key = guestKeyFrom(request.headers.get("cookie"));
  if (!key) return false;
  const keyHash = hashGuestKey(key);
  await prisma.$transaction(async (tx) => {
    const found = await tx.portalConversation.findFirst({ where: { guestKeyHash: keyHash, customerId: null }, select: { id: true, customerId: true, guestKeyHash: true } });
    if (!claimable(found, keyHash) || !found) return;
    await tx.portalConversation.updateMany({ where: { id: found.id, customerId: null, guestKeyHash: keyHash }, data: { customerId: userId, customerName: userName, guestKeyHash: null } });
  });
  return true;
}

/** Staff replies a guest has not read yet, in the conversation of their cookie (0 without one). */
async function guestUnread(request: Request): Promise<number> {
  const key = guestKeyFrom(request.headers.get("cookie"));
  if (!key) return 0;
  const row = await prisma.portalConversation.findFirst({
    where: { guestKeyHash: hashGuestKey(key), customerId: null },
    select: { customerReadAt: true, messages: { orderBy: { createdAt: "desc" }, take: 10, select: { sender: true, createdAt: true } } }
  }).catch(() => null);
  return row ? unreadForCustomer(row.messages, row.customerReadAt) : 0;
}

export async function GET(request: Request) {
  const user = await getCurrentUser();
  // Staff get no chat button at all; guests use /api/chat/guest.
  if (user && user.role !== "CUSTOMER") return Response.json({ guest: false, staff: true, unread: 0, conversations: [] }, { headers: { "Cache-Control": "private, no-store" } });
  if (!user) return Response.json({ guest: true, unread: await guestUnread(request), conversations: [] }, { headers: { "Cache-Control": "private, no-store" } });
  const claimed = await claimGuestChat(request, user.id, user.name).catch(() => false);
  const headers: Record<string, string> = { "Cache-Control": "private, no-store", ...(claimed ? { "Set-Cookie": clearGuestCookie(siteOrigin().startsWith("https://")) } : {}) };
  const query = new URL(request.url).searchParams;
  const countOnly = query.get("scope") === "count";
  // The help panel shows the latest few; the messages page asks for more.
  const many = query.get("scope") === "all";
  const rows = await prisma.portalConversation.findMany({
    where: { customerId: user.id },
    orderBy: { lastMessageAt: "desc" },
    take: countOnly ? 20 : many ? 50 : 10,
    select: { id: true, reference: true, subject: true, status: true, customerReadAt: true, lastMessageAt: true, messages: { orderBy: { createdAt: "desc" }, take: countOnly ? 10 : 100, select: { id: true, sender: true, body: true, mediaId: true, createdAt: true } } }
  });
  const unread = rows.reduce((sum, row) => sum + unreadForCustomer(row.messages, row.customerReadAt), 0);
  if (countOnly) return Response.json({ guest: false, unread }, { headers });
  return Response.json({
    guest: false, unread, assistant: await chatHelperOn(),
    conversations: rows.map(row => ({
      id: row.id, reference: row.reference, subject: row.subject, status: row.status, lastMessageAt: row.lastMessageAt,
      unread: unreadForCustomer(row.messages, row.customerReadAt),
      messages: [...row.messages].reverse().map(message => ({ id: message.id, fromStaff: message.sender !== "CUSTOMER", ai: message.sender === AI_SENDER, body: message.body, mediaId: message.mediaId, createdAt: message.createdAt }))
    }))
  }, { headers });
}

export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) return Response.json({ error: "Kirish talab qilinadi." }, { status: 401 });
  if (user.role !== "CUSTOMER") return Response.json({ error: "Faqat mijozlar xabar yuborishi mumkin." }, { status: 403 });
  if (!(await checkRateLimit("portal-message", user.id, 20, 60 * 60 * 1000))) {
    return Response.json({ error: "Xabar yuborish limiti oshdi. Keyinroq urinib ko‘ring." }, { status: 429 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "So‘rov JSON formatida bo‘lishi kerak." }, { status: 400 });
  }
  const parsed = messageSchema.safeParse(body);
  if (!parsed.success) {
    return Response.json({ error: "Xabar 1–3000 belgi bo‘lishi kerak." }, { status: 400 });
  }

  try {
    const reference = `MSG-${new Date().getUTCFullYear()}-${randomBytes(8).toString("hex").toUpperCase()}`;
    const conversation = await prisma.$transaction(async (tx) => {
      const created = await tx.portalConversation.create({
        data: {
          reference,
          category: "MESSAGE",
          sourceType: "CUSTOMER_MESSAGE",
          sourceId: reference,
          subject: "Saytdan yangi xabar",
          customerName: user.name,
          customerId: user.id,
          messages: { create: { sender: "CUSTOMER", body: parsed.data.message } }
        },
        select: { id: true, reference: true }
      });
      const admins = await tx.user.findMany({
        where: { role: { in: ["FOUNDER", "ADMIN", "STAFF"] }, active: true },
        select: { id: true }
      });
      if (admins.length > 0) {
        schedulePushFlush();
        await tx.notification.createMany({
          data: admins.map((admin) => ({
            userId: admin.id,
            channel: "IN_APP",
            event: "CUSTOMER_MESSAGE_RECEIVED",
            status: "DELIVERED",
            payload: { reference: created.reference, conversationId: created.id }
          }))
        });
      }
      return created;
    });

    const telegramSent = await notifyTelegramAdmins([
      "<b>Saytdan yangi mijoz xabari</b>",
      `Murojaat: <code>${escapeTelegramHtml(conversation.reference)}</code>`,
      `Mijoz: ${escapeTelegramHtml(user.name)} · ${escapeTelegramHtml(user.email)}`,
      "",
      escapeTelegramHtml(parsed.data.message),
      "",
      `Javob: <code>/reply ${escapeTelegramHtml(conversation.reference)} matn</code>`
    ].join("\n"), conversation.reference);

    scheduleChatAgent(conversation.id);
    return Response.json({ reference: conversation.reference, telegramSent }, { status: 201 });
  } catch (error) {
    console.error("Customer portal message submission failed", error);
    return Response.json({ error: "Xabarni saqlab bo‘lmadi. Iltimos, qayta urinib ko‘ring." }, { status: 500 });
  }
}
