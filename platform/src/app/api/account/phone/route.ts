import { clientIp } from "@/lib/client-ip";
import { createMergeOffer } from "@/lib/account-merge";
import { z } from "zod";
import { endOtherSessions, getCurrentUser } from "@/lib/auth";
import { createHash, randomBytes } from "node:crypto";
import { issuePhoneVerification, lockPhone, otpChannels, phoneAccounts, phoneVerifyTarget, telegramAvailable, verifyOtp } from "@/lib/otp";
import { decidePhoneAttach, phoneChangeNeedsReauth, replacesProvedPhone, requestedPhone, type AccountPhone } from "@/lib/phone-change";
import { notifySecurityChange, requireReauth } from "@/lib/reauth";
import { canDisconnect, signInMethods } from "@/lib/sign-in-methods";
import { isReservedEmail } from "@/lib/validation";
import { normalizePhone } from "@/lib/phone";
import { maskPhone, startTelegramPhoneCheck } from "@/lib/phone-telegram";
import { prisma } from "@/lib/prisma";
import { rateLimit, tooManyAttempts } from "@/lib/rate-limit";

export const runtime = "nodejs";

const noStore = { "Cache-Control": "private, no-store" };
const phoneField = z.string().trim().max(40).optional();
const schema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("send"), phone: phoneField }),
  z.object({ action: z.literal("telegram"), phone: phoneField }),
  z.object({ action: z.literal("verify"), phone: phoneField, code: z.string().trim().regex(/^\d{6}$/) }),
  z.object({ action: z.literal("remove") })
]);

/** After the person confirmed it is them for a new number, further codes to that number need no new confirmation for a while. */
const CHANGE_OK_MS = 30 * 60 * 1000;
const CHANGE_OK = "PHONE_CHANGE_OK";

async function accountPhone(userId: string): Promise<AccountPhone & { typed: string | null }> {
  const account = await prisma.user.findUnique({ where: { id: userId }, select: { phone: true, phoneVerifiedAt: true } });
  return { typed: account?.phone ?? null, phone: account?.phone ?? null, verified: Boolean(account?.phoneVerifiedAt) };
}

/** Whether the profile number is proved, and which ways of proving a number work right now. */
export async function GET() {
  const user = await getCurrentUser();
  if (!user) return Response.json({ error: "Kirish talab qilinadi." }, { status: 401 });
  const account = await accountPhone(user.id);
  const channels = await otpChannels();
  return Response.json({
    hasPhone: Boolean(account.typed), supported: Boolean(account.phone && normalizePhone(account.phone)), verified: account.verified,
    sms: channels.sms, telegram: await telegramAvailable()
  }, { headers: noStore });
}

/**
 * Attaches a number to the account, customers and staff alike. `send` / `telegram` take the number typed in the
 * dialog (or, with none, the stored number that was never proved) and send a code bound to this account and that
 * number; nothing is written to the account. `verify` takes the number and the code, and only a code for exactly
 * this account and number writes `phone` and `phoneVerifiedAt`, together. Until then a proved number stays in
 * place and keeps working. A new number first needs the person to confirm it is them.
 */
export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) return Response.json({ error: "Kirish talab qilinadi." }, { status: 401 });
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return Response.json({ error: "So‘rov noto‘g‘ri." }, { status: 400 });
  const input = parsed.data;
  const account = await accountPhone(user.id);

  if (input.action === "remove") return removePhone(user, account);

  const phone = requestedPhone(input.phone, account);
  if (!phone) {
    if (!input.phone?.trim() && !account.typed) return Response.json({ error: "Telefon raqamini kiriting.", code: "NO_PHONE" }, { status: 400 });
    if (!input.phone?.trim() && account.verified) return Response.json({ ok: true, verified: true });
    return Response.json({ error: "Faqat O‘zbekiston raqamini tasdiqlash mumkin.", code: "UNSUPPORTED_PHONE" }, { status: 400 });
  }
  if (account.verified && account.phone && normalizePhone(account.phone) === phone) return Response.json({ ok: true, verified: true });
  const target = phoneVerifyTarget(user.id, phone);

  if (input.action === "send" || input.action === "telegram") {
    // Asked before the limits, so the retry after the confirmation window does not spend a second send.
    if (phoneChangeNeedsReauth(account, phone)) {
      // A stolen session must not be able to attach its own number. The confirmation is asked once per number,
      // then a resend or the other channel within the next half hour needs none.
      const granted = await prisma.otpCode.findFirst({ where: { purpose: CHANGE_OK, target, consumedAt: null, expiresAt: { gt: new Date() } }, select: { id: true } });
      if (!granted) {
        const confirmed = await requireReauth(user, "PHONE");
        if (confirmed instanceof Response) return confirmed;
        await prisma.otpCode.create({ data: { purpose: CHANGE_OK, target, codeHash: createHash("sha256").update(randomBytes(16)).digest("hex"), expiresAt: new Date(Date.now() + CHANGE_OK_MS) } });
      }
    }
    // The same limits as sign-in codes (1a): per account, per number and per address.
    const limited = await rateLimit("phone-verify-send", user.id, 5, 60 * 60 * 1000);
    if (!limited.ok) return tooManyAttempts(limited.retryAfterSeconds);
    const perPhone = await rateLimit("phone-verify-target", phone, 6, 60 * 60 * 1000);
    if (!perPhone.ok) return tooManyAttempts(perPhone.retryAfterSeconds);
    const perIp = await rateLimit("phone-verify-ip", clientIp(request), 12, 60 * 60 * 1000);
    if (!perIp.ok) return tooManyAttempts(perIp.retryAfterSeconds);
    if (input.action === "telegram") {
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
  // The code's target is this account and this number: a code sent for another number or account never matches.
  if (!(await verifyOtp("VERIFY_PHONE", target, input.code))) {
    return Response.json({ error: "Kod noto‘g‘ri yoki muddati tugagan.", code: "WRONG_CODE" }, { status: 401 });
  }
  const done = await prisma.$transaction(async (tx) => {
    await lockPhone(tx, phone);
    const before = await tx.user.findUnique({ where: { id: user.id }, select: { phone: true, phoneVerifiedAt: true } });
    const decision = decidePhoneAttach(user, await phoneAccounts(phone, tx));
    // A proved number belongs to one account and is never moved silently (that would let a stolen session take
    // someone's sign-in). The code just proved the person holds it, so a customer may merge the two accounts instead.
    if (decision.kind === "elsewhere") return { kind: "elsewhere" as const };
    if (decision.kind === "merge") {
      await createMergeOffer(user.id, decision.otherId, "phone", tx);
      return { kind: "merge" as const };
    }
    await tx.user.update({ where: { id: user.id }, data: { phone, phoneVerifiedAt: new Date() } });
    await tx.otpCode.updateMany({ where: { purpose: CHANGE_OK, target, consumedAt: null }, data: { consumedAt: new Date() } });
    const replaced = replacesProvedPhone({ phone: before?.phone ?? null, verified: Boolean(before?.phoneVerifiedAt) }, phone);
    await tx.auditLog.create({ data: { actorId: user.id, action: replaced ? "PHONE_REPLACED" : "PHONE_VERIFIED", entity: "User", entityId: user.id, metadata: { phone: maskPhone(phone), ...(replaced ? { previous: before?.phone ? maskPhone(before.phone) : null } : {}) } } });
    return { kind: "verified" as const, replaced };
  });
  if (done.kind === "elsewhere") return Response.json({ error: "Bu raqam boshqa hisobda tasdiqlangan. Yordamga yozing.", code: "PHONE_ELSEWHERE" }, { status: 409 });
  if (done.kind === "merge") return Response.json({ error: "Bu raqam boshqa hisobingizga bog‘langan. Hisoblarni birlashtirishingiz mumkin.", code: "MERGE_OFFERED", merge: true }, { status: 409 });
  if (done.replaced) {
    await endOtherSessions(user.id);
    await notifySecurityChange(user.id, "Hisobingiz telefon raqami o‘zgartirildi.");
  }
  return Response.json({ ok: true, verified: true, phone });
}

type SignedIn = NonNullable<Awaited<ReturnType<typeof getCurrentUser>>>;

/** Takes the number off the account, after the person confirmed it is them; never the last way in. */
async function removePhone(user: SignedIn, account: AccountPhone & { typed: string | null }) {
  if (!account.typed) return Response.json({ ok: true });
  if (account.verified) {
    const full = await prisma.user.findUnique({ where: { id: user.id }, select: { email: true, passwordSet: true, telegramChatId: true, oauthAccounts: { select: { provider: true } } } });
    const [channels, telegram] = await Promise.all([otpChannels(), telegramAvailable()]);
    const methods = signInMethods({
      passwordSet: Boolean(full?.passwordSet), realEmail: Boolean(full && !isReservedEmail(full.email) && !full.email.endsWith(".invalid")), phoneVerified: true,
      phoneCodes: channels.sms || telegram, telegram: Boolean(full?.telegramChatId), oauth: full?.oauthAccounts.map(item => item.provider) ?? []
    });
    if (!canDisconnect(methods, "phone") && methods.includes("phone")) {
      return Response.json({ error: "Bu hisobga kirishning oxirgi usuli. Avval boshqa usulni ulang.", code: "LAST_METHOD" }, { status: 409 });
    }
  }
  const confirmed = await requireReauth(user, "PHONE");
  if (confirmed instanceof Response) return confirmed;
  await prisma.$transaction([
    prisma.user.update({ where: { id: user.id }, data: { phone: null, phoneVerifiedAt: null } }),
    prisma.auditLog.create({ data: { actorId: user.id, action: "PHONE_REMOVED", entity: "User", entityId: user.id, metadata: { phone: maskPhone(account.typed) } } })
  ]);
  if (account.verified) {
    await endOtherSessions(user.id);
    await notifySecurityChange(user.id, "Hisobingizdan telefon raqami olib tashlandi.");
  }
  return Response.json({ ok: true });
}
