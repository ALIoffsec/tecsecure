import bcrypt from "bcryptjs";
import { getCurrentUser, createSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { checkRateLimit } from "@/lib/rate-limit";
import { revokeOpenTickets } from "@/lib/two-factor";
import { endOtherSessions } from "@/lib/auth";
import { notifySecurityChange, requireReauth } from "@/lib/reauth";
import { passwordSetState } from "@/lib/password-set";
import { z } from "zod";

export const runtime = "nodejs";
const schema = z.object({
  currentPassword: z.string().min(1).max(128),
  newPassword: z.string().min(8).max(128)
});

export async function PATCH(request: Request) {
  const user = await getCurrentUser();
  if (!user) return Response.json({ error: "Kirish talab qilinadi." }, { status: 401 });
  if (!(await checkRateLimit("password-change", user.id, 5, 60 * 60 * 1000))) {
    return Response.json({ error: "Urinishlar limiti oshdi. Keyinroq urinib ko‘ring." }, { status: 429 });
  }
  let body: unknown;
  try { body = await request.json(); } catch {
    return Response.json({ error: "So‘rov JSON formatida bo‘lishi kerak." }, { status: 400 });
  }
  const parsed = schema.safeParse(body);
  if (!parsed.success) return Response.json({ error: "Parol talablarga mos emas." }, { status: 400 });

  try {
    const account = await prisma.user.findUnique({ where: { id: user.id }, select: { passwordHash: true } });
    if (!account || !(await bcrypt.compare(parsed.data.currentPassword, account.passwordHash))) {
      return Response.json({ error: "Joriy parol noto‘g‘ri." }, { status: 400 });
    }
    const passwordHash = await bcrypt.hash(parsed.data.newPassword, 12);
    await prisma.$transaction([
      prisma.user.update({ where: { id: user.id }, data: { passwordHash, passwordSet: true } }),
      prisma.session.deleteMany({ where: { userId: user.id } }),
      prisma.auditLog.create({ data: { actorId: user.id, action: "PASSWORD_CHANGED", entity: "User", entityId: user.id } })
    ]);
    await revokeOpenTickets(user.id);
    await createSession(user.id);
    return Response.json({ ok: true });
  } catch (error) {
    console.error("Password change failed", error);
    return Response.json({ error: "Parolni yangilab bo‘lmadi." }, { status: 500 });
  }
}

const setSchema = z.object({ newPassword: z.string().min(8).max(128), confirm: z.string().min(8).max(128) });

/**
 * "Set a password" for an account whose password nobody chose (Telegram, phone or OAuth). No old password is
 * asked; the person confirms with the usual re-check (Telegram, phone code or a recent sign-in). Needs a real
 * email proved with a code, since email and password sign-in trusts it. Afterwards the account changes its
 * password the usual way.
 */
export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) return Response.json({ error: "Kirish talab qilinadi." }, { status: 401 });
  if (!(await checkRateLimit("password-set", user.id, 5, 60 * 60 * 1000))) {
    return Response.json({ error: "Urinishlar limiti oshdi. Keyinroq urinib ko‘ring." }, { status: 429 });
  }
  const parsed = setSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return Response.json({ error: "Parol talablarga mos emas." }, { status: 400 });
  if (parsed.data.newPassword !== parsed.data.confirm) return Response.json({ error: "Parollar bir xil emas.", code: "PASSWORD_MISMATCH" }, { status: 400 });
  const account = await prisma.user.findUnique({ where: { id: user.id }, select: { passwordSet: true, email: true, emailVerifiedAt: true } });
  if (!account) return Response.json({ error: "Kirish talab qilinadi." }, { status: 401 });
  const state = passwordSetState(account);
  if (state === "change") return Response.json({ error: "Parol allaqachon o‘rnatilgan. Uni joriy parol bilan o‘zgartiring.", code: "ALREADY_SET" }, { status: 409 });
  if (state === "needsEmail") return Response.json({ error: "Avval profilga haqiqiy email manzilingizni kiriting.", code: "NO_EMAIL" }, { status: 400 });
  if (state === "needsEmailCheck") return Response.json({ error: "Avval emailni kod bilan tasdiqlang.", code: "EMAIL_UNVERIFIED" }, { status: 400 });
  const confirmed = await requireReauth(user, "PASSWORD_SET");
  if (confirmed instanceof Response) return confirmed;
  const passwordHash = await bcrypt.hash(parsed.data.newPassword, 12);
  // Set only while it is still unset, so two parallel requests cannot both pass.
  const updated = await prisma.user.updateMany({ where: { id: user.id, passwordSet: false }, data: { passwordHash, passwordSet: true } });
  if (updated.count !== 1) return Response.json({ error: "Parol allaqachon o‘rnatilgan.", code: "ALREADY_SET" }, { status: 409 });
  await prisma.auditLog.create({ data: { actorId: user.id, action: "PASSWORD_SET", entity: "User", entityId: user.id } });
  await revokeOpenTickets(user.id);
  await endOtherSessions(user.id);
  await notifySecurityChange(user.id, "Hisobingizga parol o‘rnatildi: endi email va parol bilan ham kirish mumkin.");
  return Response.json({ ok: true });
}
