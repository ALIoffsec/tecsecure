import { clientIp } from "@/lib/client-ip";
import { createMergeOffer } from "@/lib/account-merge";
import { z } from "zod";
import { getCurrentUser } from "@/lib/auth";
import { issuePhoneVerification, lockPhone, otpChannels, phoneAccounts, phoneVerifyTarget, telegramAvailable, verifyOtp } from "@/lib/otp";
import { normalizePhone } from "@/lib/phone";
import { maskPhone, startTelegramPhoneCheck } from "@/lib/phone-telegram";
import { prisma } from "@/lib/prisma";
import { rateLimit, tooManyAttempts } from "@/lib/rate-limit";

export const runtime = "nodejs";

const noStore = { "Cache-Control": "private, no-store" };
const schema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("send") }),
  z.object({ action: z.literal("telegram") }),
  z.object({ action: z.literal("verify"), code: z.string().trim().regex(/^\d{6}$/) })
]);

async function accountPhone(userId: string) {
  const account = await prisma.user.findUnique({ where: { id: userId }, select: { phone: true, phoneVerifiedAt: true } });
  const phone = account?.phone ? normalizePhone(account.phone) : null;
  return { typed: account?.phone ?? null, phone, verified: Boolean(account?.phoneVerifiedAt) };
}

/** Whether the profile number is proved, and which ways of proving it work right now. */
export async function GET() {
  const user = await getCurrentUser();
  if (!user) return Response.json({ error: "Kirish talab qilinadi." }, { status: 401 });
  const { typed, phone, verified } = await accountPhone(user.id);
  const channels = await otpChannels();
  return Response.json({
    hasPhone: Boolean(typed), supported: Boolean(phone), verified,
    sms: channels.sms, telegram: await telegramAvailable()
  }, { headers: noStore });
}

/**
 * Proves the number in the profile: a code sent to the number itself (or through Telegram's own contact
 * check), bound to this account. Once proved, sign-in by phone finds this account, and the number stops
 * counting on any other account (its text stays there).
 */
export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) return Response.json({ error: "Kirish talab qilinadi." }, { status: 401 });
  if (user.role !== "CUSTOMER") return Response.json({ error: "Bu amal uchun ruxsat yo‘q." }, { status: 403 });
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return Response.json({ error: "So‘rov noto‘g‘ri." }, { status: 400 });

  const { typed, phone, verified } = await accountPhone(user.id);
  if (!typed) return Response.json({ error: "Avval profilga telefon raqamini kiriting.", code: "NO_PHONE" }, { status: 400 });
  if (!phone) return Response.json({ error: "Faqat O‘zbekiston raqamini tasdiqlash mumkin.", code: "UNSUPPORTED_PHONE" }, { status: 400 });
  if (verified) return Response.json({ ok: true, verified: true });

  if (parsed.data.action === "send" || parsed.data.action === "telegram") {
    // The same limits as sign-in codes (1a): per account, per number and per address.
    const limited = await rateLimit("phone-verify-send", user.id, 5, 60 * 60 * 1000);
    if (!limited.ok) return tooManyAttempts(limited.retryAfterSeconds);
    const perPhone = await rateLimit("phone-verify-target", phone, 6, 60 * 60 * 1000);
    if (!perPhone.ok) return tooManyAttempts(perPhone.retryAfterSeconds);
    const perIp = await rateLimit("phone-verify-ip", clientIp(request), 12, 60 * 60 * 1000);
    if (!perIp.ok) return tooManyAttempts(perIp.retryAfterSeconds);
    if (parsed.data.action === "telegram") {
      const link = await startTelegramPhoneCheck({ verifyFor: user.id }, phone);
      if (!link) return Response.json({ error: "Telegram bot hali sozlanmagan.", code: "NO_TELEGRAM" }, { status: 503 });
      return Response.json({ ok: true, link, phone: maskPhone(phone) });
    }
    try {
      const via = await issuePhoneVerification(user.id, phone);
      if (via === "none") return Response.json({ error: "SMS xizmati hozircha ishlamayapti.", code: "NO_CHANNEL" }, { status: 503 });
      return Response.json({ ok: true, via, phone: maskPhone(phone) });
    } catch (error) {
      console.error("Sending a phone check code failed", error instanceof Error ? error.message : "UnknownError");
      return Response.json({ error: "Kodni yuborib bo‘lmadi. Keyinroq urinib ko‘ring.", code: "SEND_FAILED" }, { status: 502 });
    }
  }

  const limited = await rateLimit("phone-verify-check", user.id, 20, 60 * 60 * 1000);
  if (!limited.ok) return tooManyAttempts(limited.retryAfterSeconds);
  const checkIp = await rateLimit("phone-verify-check-ip", clientIp(request), 30, 60 * 60 * 1000);
  if (!checkIp.ok) return tooManyAttempts(checkIp.retryAfterSeconds);
  if (!(await verifyOtp("VERIFY_PHONE", phoneVerifyTarget(user.id, phone), parsed.data.code))) {
    return Response.json({ error: "Kod noto‘g‘ri yoki muddati tugagan.", code: "WRONG_CODE" }, { status: 401 });
  }
  const done = await prisma.$transaction(async (tx) => {
    await lockPhone(tx, phone);
    const current = await tx.user.findUnique({ where: { id: user.id }, select: { phone: true } });
    // The number was changed while the code was on its way: the code proves the old one only.
    if (!current?.phone || normalizePhone(current.phone) !== phone) return "changed" as const;
    const others = (await phoneAccounts(phone, tx)).filter(account => account.id !== user.id && account.phoneVerifiedAt);
    if (others.length) {
      // A proved number belongs to one account and is never moved silently (that would let a stolen session take
      // someone's sign-in). The code just proved the person holds it, so they may merge the two accounts instead.
      const other = others.length === 1 && others[0].role === "CUSTOMER" && others[0].active ? others[0] : null;
      if (!other) return "elsewhere" as const;
      await createMergeOffer(user.id, other.id, "phone", tx);
      return "merge" as const;
    }
    await tx.user.update({ where: { id: user.id }, data: { phone, phoneVerifiedAt: new Date() } });
    await tx.auditLog.create({ data: { actorId: user.id, action: "PHONE_VERIFIED", entity: "User", entityId: user.id, metadata: { phone: maskPhone(phone) } } });
    return "verified" as const;
  });
  if (done === "changed") return Response.json({ error: "Raqam o‘zgargan. Kodni qaytadan oling.", code: "PHONE_CHANGED" }, { status: 409 });
  if (done === "elsewhere") return Response.json({ error: "Bu raqam boshqa hisobda tasdiqlangan. Yordamga yozing.", code: "PHONE_ELSEWHERE" }, { status: 409 });
  if (done === "merge") return Response.json({ error: "Bu raqam boshqa hisobingizga bog‘langan. Hisoblarni birlashtirishingiz mumkin.", code: "MERGE_OFFERED", merge: true }, { status: 409 });
  return Response.json({ ok: true, verified: true });
}
