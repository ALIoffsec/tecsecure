import { cookies } from "next/headers";
import { z } from "zod";
import { getCurrentUser } from "@/lib/auth";
import { getAuthOptions } from "@/lib/next-auth";
import { OAUTH_LINK_COOKIE, OAUTH_LINK_SECONDS, OAUTH_PROVIDERS, linkIntent } from "@/lib/oauth-link";
import { otpChannels, normalizePhone, telegramAvailable } from "@/lib/otp";
import { prisma } from "@/lib/prisma";
import { checkRateLimit } from "@/lib/rate-limit";
import { notifySecurityChange, requireReauth } from "@/lib/reauth";
import { canDisconnect, signInMethods } from "@/lib/sign-in-methods";

export const runtime = "nodejs";
const schema = z.object({ provider: z.enum(OAUTH_PROVIDERS) });

async function configured(provider: string) {
  const options = await getAuthOptions();
  return options.providers.some(item => item.id === provider);
}

/** Starts connecting an OAuth login: after the re-check, a 10-minute signed intent for this account and provider. */
export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) return Response.json({ error: "Kirish talab qilinadi." }, { status: 401 });
  if (!(await checkRateLimit("oauth-link", user.id, 10, 60 * 60 * 1000))) return Response.json({ error: "Urinishlar limiti oshdi. Keyinroq urinib ko‘ring." }, { status: 429 });
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success || !(await configured(parsed.data.provider)) || !process.env.NEXTAUTH_SECRET) return Response.json({ error: "Bu xizmat ulanmagan." }, { status: 400 });
  const confirmed = await requireReauth(user, "OAUTH_LINK");
  if (confirmed instanceof Response) return confirmed;
  (await cookies()).set(OAUTH_LINK_COOKIE, linkIntent(user.id, parsed.data.provider, process.env.NEXTAUTH_SECRET), {
    httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", path: "/", maxAge: OAUTH_LINK_SECONDS
  });
  return Response.json({ ok: true });
}

/** Disconnects an OAuth login, unless it is the last way into the account. */
export async function DELETE(request: Request) {
  const user = await getCurrentUser();
  if (!user) return Response.json({ error: "Kirish talab qilinadi." }, { status: 401 });
  if (!(await checkRateLimit("oauth-link", user.id, 10, 60 * 60 * 1000))) return Response.json({ error: "Urinishlar limiti oshdi. Keyinroq urinib ko‘ring." }, { status: 429 });
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return Response.json({ error: "So‘rov noto‘g‘ri." }, { status: 400 });
  const [account, channels, telegram, options] = await Promise.all([
    prisma.user.findUnique({ where: { id: user.id }, select: { email: true, passwordSet: true, phone: true, phoneVerifiedAt: true, telegramChatId: true, oauthAccounts: { select: { provider: true } } } }),
    otpChannels(), telegramAvailable(), getAuthOptions()
  ]);
  if (!account) return Response.json({ error: "Kirish talab qilinadi." }, { status: 401 });
  const available = new Set(options.providers.map(provider => provider.id));
  const methods = signInMethods({
    passwordSet: account.passwordSet, realEmail: !account.email.endsWith(".invalid"),
    phoneVerified: Boolean(account.phoneVerifiedAt && account.phone && normalizePhone(account.phone)), phoneCodes: channels.sms || telegram,
    telegram: Boolean(account.telegramChatId), oauth: [...new Set(account.oauthAccounts.map(item => item.provider).filter(provider => available.has(provider)))]
  });
  if (!account.oauthAccounts.some(item => item.provider === parsed.data.provider)) return Response.json({ ok: true });
  if (!canDisconnect(methods, `oauth:${parsed.data.provider}`)) {
    return Response.json({ error: "Bu hisobga kirishning oxirgi usuli. Avval boshqa usulni ulang.", code: "LAST_METHOD" }, { status: 409 });
  }
  const confirmed = await requireReauth(user, "OAUTH_LINK");
  if (confirmed instanceof Response) return confirmed;
  await prisma.$transaction([
    prisma.oAuthAccount.deleteMany({ where: { userId: user.id, provider: parsed.data.provider } }),
    prisma.auditLog.create({ data: { actorId: user.id, action: "OAUTH_UNLINKED", entity: "User", entityId: user.id, metadata: { provider: parsed.data.provider } } })
  ]);
  await notifySecurityChange(user.id, `Hisobingizdan ${parsed.data.provider} orqali kirish uzildi.`);
  return Response.json({ ok: true });
}
