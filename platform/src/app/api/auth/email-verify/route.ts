import { randomInt } from "node:crypto";
import { z } from "zod";
import { getCurrentUser } from "@/lib/auth";
import { mailConfigured, sendMail } from "@/lib/mailer";
import { hashCode, verifyOtp } from "@/lib/otp";
import { emailVerifyTarget, isStandInEmail } from "@/lib/password-set";
import { prisma } from "@/lib/prisma";
import { checkRateLimit } from "@/lib/rate-limit";
import { isReservedEmail } from "@/lib/validation";

export const runtime = "nodejs";

const CODE_MS = 10 * 60 * 1000;
const schema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("send") }),
  z.object({ action: z.literal("confirm"), code: z.string().trim().regex(/^\d{6}$/) })
]);

/**
 * Proves the account's email address with a code sent to it. Needed before a Telegram, phone or OAuth account
 * may set a password (email and password sign-in trusts the address). The code is bound to the account and the
 * address, so changing the address makes it worthless.
 */
export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) return Response.json({ error: "Kirish talab qilinadi." }, { status: 401 });
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return Response.json({ error: "So‘rov noto‘g‘ri." }, { status: 400 });
  const account = await prisma.user.findUnique({ where: { id: user.id }, select: { email: true, emailVerifiedAt: true } });
  if (!account) return Response.json({ error: "Kirish talab qilinadi." }, { status: 401 });
  if (isStandInEmail(account.email) || isReservedEmail(account.email)) {
    return Response.json({ error: "Avval profilga haqiqiy email manzilingizni kiriting.", code: "NO_EMAIL" }, { status: 400 });
  }
  if (account.emailVerifiedAt) return Response.json({ ok: true, verified: true });
  const target = emailVerifyTarget(user.id, account.email);

  if (parsed.data.action === "send") {
    if (!(await checkRateLimit("email-verify-send", user.id, 5, 60 * 60 * 1000))) return Response.json({ error: "Urinishlar limiti oshdi. Keyinroq urinib ko‘ring." }, { status: 429 });
    if (!(await mailConfigured())) return Response.json({ error: "Email yuborish hozircha sozlanmagan.", code: "NO_MAIL" }, { status: 503 });
    const code = String(randomInt(100000, 1000000));
    await prisma.otpCode.updateMany({ where: { purpose: "VERIFY_EMAIL", target, consumedAt: null }, data: { consumedAt: new Date() } });
    const record = await prisma.otpCode.create({ data: { purpose: "VERIFY_EMAIL", target, codeHash: hashCode(code, target), expiresAt: new Date(Date.now() + CODE_MS) }, select: { id: true } });
    try {
      await sendMail(account.email, "Tecsecure: emailni tasdiqlash kodi", `Tecsecure hisobingizdagi emailni tasdiqlash kodi: ${code}\nKod 10 daqiqa amal qiladi. Buni siz so‘ramagan bo‘lsangiz, xatni e’tiborsiz qoldiring.`, code);
    } catch (error) {
      await prisma.otpCode.delete({ where: { id: record.id } }).catch(() => undefined);
      console.error("Sending an email check code failed", error instanceof Error ? error.message : "UnknownError");
      return Response.json({ error: "Kodni yuborib bo‘lmadi. Keyinroq urinib ko‘ring." }, { status: 502 });
    }
    return Response.json({ ok: true, sent: true });
  }

  if (!(await checkRateLimit("email-verify-confirm", user.id, 15, 60 * 60 * 1000))) return Response.json({ error: "Urinishlar limiti oshdi. Keyinroq urinib ko‘ring." }, { status: 429 });
  if (!(await verifyOtp("VERIFY_EMAIL", target, parsed.data.code))) return Response.json({ error: "Kod noto‘g‘ri yoki muddati tugagan.", code: "WRONG_CODE" }, { status: 400 });
  // Only while the address is still the one the code went to.
  const updated = await prisma.user.updateMany({ where: { id: user.id, email: account.email }, data: { emailVerifiedAt: new Date() } });
  if (updated.count !== 1) return Response.json({ error: "Email o‘zgargan. Kodni qaytadan oling." }, { status: 409 });
  await prisma.auditLog.create({ data: { actorId: user.id, action: "EMAIL_VERIFIED", entity: "User", entityId: user.id } });
  return Response.json({ ok: true, verified: true });
}
