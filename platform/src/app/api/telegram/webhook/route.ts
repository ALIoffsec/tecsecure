import { releaseDeletedTelegram } from "@/lib/sign-in-identity";
import { createMergeOffer } from "@/lib/account-merge";
import { reviewWalletTransaction, WalletReviewError, walletReviewMessages } from "@/lib/wallet-review";
import { afterMessage } from "@/lib/conversations";
import { markFirstResponse } from "@/lib/crm-desk";
import { timingSafeEqual } from "node:crypto";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { handleShopBotUpdate } from "@/lib/shop-bot";
import {
  answerTelegramCallbackQuery,
  createTelegramAdminKeyboard,
  editTelegramAdminMessage,
  escapeTelegramHtml,
  getTelegramAdminPanelUrl,
  parseTelegramAdminCallbackData,
  parseTelegramWalletCallbackData,
  walletDecisionText,
  notifyTelegramUser,
  withTelegramBot,
  sendTelegramMessage
} from "@/lib/telegram";
import { getTelegramCredentials } from "@/lib/integration-credentials";
import { onPhoneCheckStart, onSharedContact, PHONE_START_PREFIX } from "@/lib/phone-telegram";
import { schedulePushFlush } from "@/lib/push-server";
import { mailReply } from "@/lib/reply-mail";

export const runtime = "nodejs";

type TelegramMessageBody = {
  text?: string;
  from?: { id: number };
  contact?: { phone_number: string; user_id?: number };
  /** Present on a forwarded message: a forwarded contact proves nothing about the sender. */
  forward_origin?: unknown;
  forward_from?: unknown;
  forward_date?: number;
  message_id: number;
  chat: { id: number; type: string };
  reply_to_message?: { text?: string };
};

type TelegramUpdateBody = {
  update_id: number;
  message?: TelegramMessageBody;
  callback_query?: {
    id: string;
    from: { id: number };
    data?: string;
    message?: TelegramMessageBody;
  };
};

function hasValidSecret(received: string | null, expected: string): boolean {
  if (!received) return false;
  const receivedBytes = Buffer.from(received);
  const expectedBytes = Buffer.from(expected);
  return receivedBytes.length === expectedBytes.length && timingSafeEqual(receivedBytes, expectedBytes);
}

/** "Ali Valiyev" → "Ali V.": enough to recognise the account, not to learn the name. */
function maskName(name: string): string {
  const [first = "", second = ""] = name.trim().split(/\s+/);
  return escapeTelegramHtml(`${first.slice(0, 20)}${second ? ` ${second[0]}.` : ""}`);
}

/** The bot link from the profile: say which account it is and ask before linking anything. */
async function handleStart(update: TelegramUpdateBody, token: string): Promise<void> {
  const message = update.message;
  if (!message) return;
  const chatId = String(message.chat.id);
  const account = await prisma.user.findFirst({
    where: { telegramLinkToken: token, telegramLinkExpiresAt: { gt: new Date() }, active: true, deletedAt: null },
    select: { name: true }
  });
  if (!account) {
    await sendTelegramMessage(chatId, "Ulanish havolasi eskirgan yoki ishlatilgan. Profilingizdan yangi havola yarating.");
    return;
  }
  await sendTelegramMessage(chatId, [
    `<b>Tecsecure hisobi: ${maskName(account.name)}</b>`,
    "Shu Telegram ushbu hisobga ulansinmi?",
    "Buni siz boshlamagan bo‘lsangiz, “Yo‘q” tugmasini bosing."
  ].join("\n"), { replyMarkup: { inline_keyboard: [[{ text: "✅ Ha, ulash", callback_data: `tl:y:${token}` }, { text: "❌ Yo‘q", callback_data: `tl:n:${token}` }]] } });
}

/** The answer to that question. Only the person in that private chat can press it. */
async function handleLinkCallback(update: TelegramUpdateBody): Promise<void> {
  const callback = update.callback_query;
  if (!callback) return;
  const parsed = /^tl:([yn]):([A-Za-z0-9_-]{20,64})$/.exec(callback.data ?? "");
  const message = callback.message;
  if (!parsed || !message || message.chat.type !== "private" || String(callback.from.id) !== String(message.chat.id)) {
    await answerTelegramCallbackQuery(callback.id, "Bu amal uchun ruxsat yo‘q.");
    return;
  }
  const [, answer, token] = parsed;
  const chatId = String(message.chat.id);
  if (answer === "n") {
    await prisma.user.updateMany({ where: { telegramLinkToken: token }, data: { telegramLinkToken: null, telegramLinkExpiresAt: null } });
    await answerTelegramCallbackQuery(callback.id, "Bekor qilindi.");
    await sendTelegramMessage(chatId, "Ulanish bekor qilindi. Hech narsa o‘zgarmadi.");
    return;
  }
  const account = await prisma.user.findFirst({ where: { telegramLinkToken: token }, select: { id: true } });
  // A deleted account does not keep this chat; free it before linking it to the live one.
  await releaseDeletedTelegram(prisma, chatId);
  try {
    // Linked only while the link is fresh and the account has no Telegram yet; the token works once.
    const linked = await prisma.user.updateMany({
      where: { telegramLinkToken: token, telegramLinkExpiresAt: { gt: new Date() }, active: true, deletedAt: null, telegramChatId: null },
      data: { telegramChatId: chatId, telegramLinkToken: null, telegramLinkExpiresAt: null }
    });
    if (linked.count === 0 || !account) {
      await answerTelegramCallbackQuery(callback.id, "Havola eskirgan.");
      await sendTelegramMessage(chatId, "Ulanish havolasi eskirgan yoki ishlatilgan. Profilingizdan yangi havola yarating.");
      return;
    }
    await prisma.auditLog.create({ data: { actorId: account.id, action: "TELEGRAM_LINKED", entity: "User", entityId: account.id } });
    await answerTelegramCallbackQuery(callback.id, "Ulandi.");
    await sendTelegramMessage(chatId, "Telegram Tecsecure profilingizga ulandi. Admin javoblari va buyurtma holatlarini shu yerda olasiz.");
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      // This chat already belongs to another live account. Being in the chat proves the person holds it, so the
      // account that asked to link may merge the two (offered on the site; nothing moves here).
      const holder = await prisma.user.findUnique({ where: { telegramChatId: chatId }, select: { id: true, role: true, active: true, deletedAt: true } });
      const linker = account ? await prisma.user.findUnique({ where: { id: account.id }, select: { role: true, active: true, deletedAt: true } }) : null;
      if (account && holder && holder.id !== account.id && holder.role === "CUSTOMER" && holder.active && !holder.deletedAt && linker?.role === "CUSTOMER" && linker.active && !linker.deletedAt) {
        await createMergeOffer(account.id, holder.id, "telegram");
        await answerTelegramCallbackQuery(callback.id, "Bu Telegram boshqa hisobingizga ulangan.");
        await sendTelegramMessage(chatId, "Bu Telegram boshqa Tecsecure hisobingizga ulangan. Saytga qayting: Sozlamalar → Kirish va xavfsizlik bo‘limida “Hisoblarni birlashtirish” taklifi chiqadi.");
        return;
      }
      await answerTelegramCallbackQuery(callback.id, "Bu Telegram boshqa profilga ulangan.");
      await sendTelegramMessage(chatId, "Bu Telegram hisobi boshqa profilga ulangan. Avval o‘sha profildan uzing.");
      return;
    }
    throw error;
  }
}

async function handleAdminReply(update: TelegramUpdateBody, reference: string, body: string, adminChatId: string): Promise<void> {
  const message = update.message;
  if (!message || !adminChatId) return;
  const saved = await prisma.$transaction(async (tx) => {
    await tx.telegramUpdate.create({ data: { updateId: BigInt(update.update_id) } });
    const conversation = await tx.portalConversation.findUnique({
      where: { reference },
      select: {
        id: true,
        sourceType: true,
        sourceId: true,
        customerId: true,
        customer: { select: { telegramChatId: true } }
      }
    });
    if (!conversation) return { status: "missing" as const };
    await tx.portalMessage.create({
      data: { conversationId: conversation.id, sender: "ADMIN", body }
    });
    await tx.portalConversation.update({ where: { id: conversation.id }, data: afterMessage("ADMIN") });
    await tx.aiDraft.updateMany({ where: { agent: "CHAT", targetId: conversation.id, status: "PENDING" }, data: { status: "SENT", decidedAt: new Date() } });
    if (conversation.sourceType === "SERVICE_REQUEST") await markFirstResponse(tx, conversation.sourceId);
    if (conversation.sourceType === "PRODUCT_QUESTION") {
      await tx.productQuestion.updateMany({
        where: { id: conversation.sourceId },
        data: { answer: body, answeredAt: new Date() }
      });
    }
    if (conversation.customerId) {
      schedulePushFlush();
      await tx.notification.create({
        data: {
          userId: conversation.customerId,
          channel: "IN_APP",
          event: "SUPPORT_MESSAGE_RECEIVED",
          status: "UNREAD",
          payload: { reference }
        }
      });
    }
    return {
      status: "saved" as const,
      customerId: conversation.customerId,
      customerChatId: conversation.customer?.telegramChatId ?? null
    };
  });
  if (saved.status === "missing") {
    await sendTelegramMessage(adminChatId, `Murojaat raqami topilmadi: <code>${escapeTelegramHtml(reference)}</code>`);
    return;
  }
  if (saved.customerId) mailReply(saved.customerId, reference, body);
  if (saved.customerChatId) {
    try {
      await sendTelegramMessage(
        saved.customerChatId,
        `<b>Tecsecure javobi</b>\nMurojaat: <code>${escapeTelegramHtml(reference)}</code>\n\n${escapeTelegramHtml(body)}`
      );
    } catch (error) {
      console.error("Telegram reply delivery to customer failed", error);
    }
  }
  await sendTelegramMessage(
    adminChatId,
    saved.customerChatId
      ? "Javob profilga saqlandi va ulangan Telegram’ga yuborildi."
      : "Javob profilga saqlandi. Foydalanuvchi Telegram’ini profilidan ulasa, keyingi xabarlar unga ham boradi."
  );
}

async function buildAdminReport(): Promise<string> {
  const dayStart = new Date();
  dayStart.setHours(0, 0, 0, 0);
  const [newOrders, todayOrders, pendingWallet, openRequests] = await Promise.all([
    prisma.order.count({ where: { status: "NEW" } }),
    prisma.order.count({ where: { createdAt: { gte: dayStart } } }),
    prisma.walletTransaction.count({ where: { status: "PENDING" } }),
    prisma.serviceRequest.count({ where: { status: { in: ["NEW", "CONTACTED"] } } })
  ]);
  return [
    "<b>📊 Tecsecure hisoboti</b>",
    `Yangi buyurtmalar: <b>${newOrders}</b>`,
    `Bugungi buyurtmalar: <b>${todayOrders}</b>`,
    `Kutilayotgan hamyon arizalari: <b>${pendingWallet}</b>`,
    `Ochiq xizmat arizalari: <b>${openRequests}</b>`
  ].join("\n");
}

async function handleAdminCallback(update: TelegramUpdateBody, adminChatId: string): Promise<void> {
  const callback = update.callback_query;
  if (!callback) return;
  const message = callback.message;
  if (
    !adminChatId ||
    String(callback.from.id) !== adminChatId ||
    !message ||
    message.chat.type !== "private" ||
    String(message.chat.id) !== adminChatId
  ) {
    await answerTelegramCallbackQuery(callback.id, "Bu amal uchun ruxsat yo‘q.");
    return;
  }

  const walletAction = parseTelegramWalletCallbackData(callback.data);
  if (walletAction) {
    try {
      const transaction = await reviewWalletTransaction(walletAction.id, walletAction.decision, { id: null, via: "telegram" });
      await notifyTelegramUser(transaction.userId, walletDecisionText(transaction));
      await answerTelegramCallbackQuery(callback.id, walletAction.decision === "APPROVED" ? "Tasdiqlandi. Balans yangilandi." : "Rad etildi.");
      await sendTelegramMessage(adminChatId, `Ariza ${walletAction.decision === "APPROVED" ? "tasdiqlandi ✅" : "rad etildi ❌"}: ${Math.round(transaction.amountMinor / 100)} so‘m`, { replyToMessageId: message.message_id });
    } catch (error) {
      if (error instanceof WalletReviewError) {
        await answerTelegramCallbackQuery(callback.id, walletReviewMessages[error.code].error);
        return;
      }
      throw error;
    }
    return;
  }
  const action = parseTelegramAdminCallbackData(callback.data);
  if (!action) {
    await answerTelegramCallbackQuery(callback.id, "Tugma ma’lumoti noto‘g‘ri.");
    return;
  }
  if (action.action === "reply") {
    await answerTelegramCallbackQuery(callback.id, "Javob yozish oynasi ochildi.");
    await sendTelegramMessage(
      adminChatId,
      `Javob uchun murojaat: ${action.reference}\nShu xabarga Reply qilib javobingizni yuboring (3000 belgigacha).`,
      {
        replyToMessageId: message.message_id,
        replyMarkup: { force_reply: true, input_field_placeholder: "Javob matnini yozing" }
      }
    );
    return;
  }

  if (!message.text) {
    await answerTelegramCallbackQuery(callback.id, "Xabar matnini o‘qib bo‘lmadi.");
    return;
  }
  const currentStatus = message.text.match(/\n\n(?:🟡 Telegram holati: Jarayonda|✅ Telegram holati: Yakunlandi)$/u)?.[0];
  if (currentStatus?.includes("Yakunlandi")) {
    await answerTelegramCallbackQuery(callback.id, "Bu xabar allaqachon yakunlangan.");
    return;
  }
  if (currentStatus?.includes("Jarayonda") && action.action === "progress") {
    await answerTelegramCallbackQuery(callback.id, "Xabar allaqachon jarayonda.");
    return;
  }

  const originalText = message.text.replace(/\n\n(?:🟡 Telegram holati: Jarayonda|✅ Telegram holati: Yakunlandi)$/u, "");
  const isDone = action.action === "done";
  const statusText = isDone
    ? "✅ Telegram holati: Yakunlandi"
    : "🟡 Telegram holati: Jarayonda";
  await answerTelegramCallbackQuery(
    callback.id,
    isDone ? "Xabar yakunlangan deb belgilandi." : "Xabar jarayonga olindi."
  );
  await editTelegramAdminMessage(
    adminChatId,
    message.message_id,
    `${originalText}\n\n${statusText}`,
    createTelegramAdminKeyboard(
      action.reference,
      getTelegramAdminPanelUrl(),
      isDone ? "done" : "in_progress"
    )
  );
}

/** The answer to a plain /start: what the bot is for and a button into its Mini App. */
async function sendWelcome(chatId: string, bot: "customer" | "staff"): Promise<void> {
  const appUrl = process.env.NEXT_PUBLIC_APP_URL ?? "";
  const path = bot === "staff" ? "/tg/staff" : "/tg";
  const button = appUrl.startsWith("https://") ? { replyMarkup: { inline_keyboard: [[{ text: bot === "staff" ? "Ish oynasini ochish" : "Tecsecure’ni ochish", web_app: { url: new URL(path, appUrl).toString() } }]] } } : {};
  const text = bot === "staff"
    ? ["<b>Tecsecure xodimlar boti</b>", "Yangi arizalar, buyurtmalar, cheklar, to‘lovlar va xabarlar shu yerga keladi; har birida “Mini App’da ochish” tugmasi bor.", "Ish oynasi — sayt admin panelining telefon ko‘rinishi. Bo‘limlar: /menu · Bugungi holat: /bugun"].join("\n")
    : [
      "<b>Assalomu alaykum! Bu Tecsecure boti.</b>",
      "• Do‘kon, buyurtmalar va hisobingiz pastdagi tugma orqali ochiladi.",
      "• Saytda “Kodni Telegram orqali olish” tugmasini bosgan bo‘lsangiz, saytga qayting va o‘sha tugmani yana bir bor bosing: bot raqamingizni so‘raydi va kodni shu yerga yuboradi.",
      "• Buyurtma holati va javoblar ham shu yerga keladi."
    ].join("\n");
  await sendTelegramMessage(chatId, text, button);
}

async function handleUpdate(request: Request, bot: "customer" | "staff" | "shop"): Promise<Response> {
  let webhookSecret: string;
  let adminChatId: string;
  try {
    const credentials = await getTelegramCredentials();
    adminChatId = credentials.adminChatId;
    webhookSecret = bot === "staff" ? credentials.staffWebhookSecret : bot === "shop" ? credentials.shopWebhookSecret : credentials.webhookSecret;
  } catch (error) {
    console.error("Telegram webhook configuration unavailable", error instanceof Error ? error.name : "UnknownError");
    return Response.json({ error: "Telegram sozlamalarini o‘qib bo‘lmadi." }, { status: 503 });
  }
  if (!webhookSecret) return Response.json({ error: "Telegram webhook secret sozlanmagan." }, { status: 503 });
  if (!hasValidSecret(request.headers.get("x-telegram-bot-api-secret-token"), webhookSecret)) {
    return Response.json({ error: "Ruxsat yo‘q." }, { status: 401 });
  }
  const length = Number(request.headers.get("content-length") ?? 0);
  if (length > 64 * 1024) return Response.json({ error: "So‘rov juda katta." }, { status: 413 });
  let update: TelegramUpdateBody;
  try {
    update = await request.json() as TelegramUpdateBody;
  } catch {
    return Response.json({ error: "Noto‘g‘ri JSON." }, { status: 400 });
  }
  if (!Number.isSafeInteger(update.update_id)) {
    return Response.json({ ok: true });
  }
  if (bot === "shop") {
    try {
      await handleShopBotUpdate(update);
    } catch (error) {
      console.error("Shop bot message failed", error instanceof Error ? error.message : "UnknownError");
    }
    return Response.json({ ok: true });
  }
  if (update.callback_query?.data?.startsWith("tl:")) {
    try {
      await handleLinkCallback(update);
    } catch (error) {
      console.error("Telegram link confirmation failed", error instanceof Error ? error.message : "UnknownError");
    }
    return Response.json({ ok: true });
  }
  if (update.callback_query) {
    try {
      await handleAdminCallback(update, adminChatId);
    } catch (error) {
      console.error("Telegram admin button processing failed", error);
      return Response.json({ error: "Tugma amalini bajarib bo‘lmadi." }, { status: 500 });
    }
    return Response.json({ ok: true });
  }
  const message = update.message;
  // A shared contact answers the phone check that a "Kodni Telegram orqali olish" link started.
  if (message?.contact && message.chat.type === "private" && bot === "customer") {
    try {
      const forwarded = Boolean(message.forward_origin || message.forward_from || message.forward_date);
      await onSharedContact(String(message.chat.id), message.from?.id, message.contact, forwarded);
    } catch (error) {
      console.error("Telegram phone check failed at the shared-contact step:", error instanceof Error ? `${error.name}: ${error.message}` : String(error));
    }
    return Response.json({ ok: true });
  }
  if (!message?.text || message.chat.type !== "private") return Response.json({ ok: true });

  const text = message.text.trim();
  const start = text.match(/^\/start(?:@\w+)?(?:\s+([A-Za-z0-9_-]{20,80}))?$/);
  if (start?.[1]?.startsWith(PHONE_START_PREFIX) && bot === "customer") {
    try {
      await onPhoneCheckStart(start[1].slice(PHONE_START_PREFIX.length), String(message.chat.id));
    } catch (error) {
      // Usually the reply could not be sent (wrong token, the person blocked the bot) or the database was unreachable.
      console.error("Telegram phone check failed at the /start step:", error instanceof Error ? `${error.name}: ${error.message}` : String(error));
    }
    return Response.json({ ok: true });
  }
  if (start?.[1]) {
    await handleStart(update, start[1]);
    return Response.json({ ok: true });
  }
  // A plain /start (or one with a parameter we do not know) used to get no answer at all.
  if (/^\/start(?:@\w+)?(?:\s|$)/.test(text) && (bot === "customer" || bot === "staff")) {
    try {
      await sendWelcome(String(message.chat.id), bot);
    } catch (error) {
      console.error("Telegram welcome failed:", error instanceof Error ? `${error.name}: ${error.message}` : String(error));
    }
    return Response.json({ ok: true });
  }

  // Staff bot: /menu (the sections as Mini App buttons) and /bugun (today's numbers), for the team chat and
  // for staff who linked this Telegram. /hisobot stays as an old name of /bugun.
  if (bot === "staff" && /^\/(menu|bugun|hisobot|report)(?:@\w+)?$/i.test(text)) {
    const chatId = String(message.chat.id);
    const staffChat = chatId === adminChatId || Boolean(await prisma.user.findFirst({ where: { telegramChatId: chatId, role: { in: ["STAFF", "ADMIN", "FOUNDER"] }, active: true, deletedAt: null }, select: { id: true } }));
    if (!staffChat) {
      await sendTelegramMessage(chatId, "Bu buyruq xodimlar uchun. Avval admin panelda Telegram’ni xodim hisobingizga ulang.");
      return Response.json({ ok: true });
    }
    const appUrl = process.env.NEXT_PUBLIC_APP_URL ?? "";
    const open = (label: string, param: string) => ({ text: label, web_app: { url: new URL(`/tg/staff?open=${param}`, appUrl).toString() } });
    const buttons = appUrl.startsWith("https://") ? { replyMarkup: { inline_keyboard: [[open("📊 Bugun", "today"), open("💬 Xabarlar", "inbox")], [open("📋 Arizalar", "rq"), open("📦 Buyurtmalar", "or")], [open("💳 To‘lovlar", "pay"), open("👛 Hamyon", "wal")]] } } : undefined;
    if (/^\/menu/i.test(text)) await sendTelegramMessage(chatId, "<b>Bo‘limlar</b>\nKerakli bo‘limni Mini App’da oching.", buttons);
    else await sendTelegramMessage(chatId, await buildAdminReport(), buttons);
    return Response.json({ ok: true });
  }
  if (!adminChatId || String(message.chat.id) !== adminChatId) {
    return Response.json({ ok: true });
  }
  const reply = text.match(/^\/reply(?:@\w+)?\s+([A-Z0-9-]{4,80})\s+([\s\S]{1,3000})$/i);
  const replyReference = message.reply_to_message?.text?.match(/(?:^|\n)Javob uchun murojaat: ([A-Z0-9-]{4,80})(?:\n|$)/i)?.[1];
  if (reply) {
    try {
      await handleAdminReply(update, reply[1].toUpperCase(), reply[2].trim(), adminChatId);
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
        return Response.json({ ok: true });
      }
      console.error("Telegram webhook processing failed", error);
      return Response.json({ error: "Xabarni saqlab bo‘lmadi." }, { status: 500 });
    }
    return Response.json({ ok: true });
  }
  if (replyReference) {
    if (text.length > 3000) {
      await sendTelegramMessage(adminChatId, "Javob 3000 belgidan oshmasligi kerak.");
      return Response.json({ ok: true });
    }
    try {
      await handleAdminReply(update, replyReference.toUpperCase(), text, adminChatId);
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
        return Response.json({ ok: true });
      }
      console.error("Telegram webhook reply-button processing failed", error);
      return Response.json({ error: "Javobni saqlab bo‘lmadi." }, { status: 500 });
    }
    return Response.json({ ok: true });
  }
  if (/^\/reply(?:@\w+)?/i.test(text)) {
    await sendTelegramMessage(adminChatId, "Format: <code>/reply MUROJAAT-RAQAMI javob matni</code> (3000 belgigacha).");
  } else {
    await sendTelegramMessage(adminChatId, "Javob berish uchun xabar ostidagi tugmani bosing yoki <code>/reply MUROJAAT-RAQAMI javob matni</code> deb yozing.");
  }
  return Response.json({ ok: true });
}

export async function POST(request: Request) {
  const requested = new URL(request.url).searchParams.get("bot");
  const bot = requested === "staff" ? "staff" : requested === "shop" ? "shop" : "customer";
  return withTelegramBot(bot, () => handleUpdate(request, bot));
}
