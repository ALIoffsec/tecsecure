import { getCurrentUser } from "@/lib/auth";
import { clientIp } from "@/lib/client-ip";
import { prisma } from "@/lib/prisma";
import { pushPublicKey } from "@/lib/push-server";
import { readSubscription } from "@/lib/push-rules";
import { checkRateLimit } from "@/lib/rate-limit";

export const runtime = "nodejs";

/**
 * Saves this browser's push address. It belongs to whoever uses the browser now: a signed-in visit ties
 * it to that account (a guest's subscription joins the account after sign-in), a signed-out one unties it.
 */
export async function POST(request: Request) {
  if (!(await pushPublicKey())) return Response.json({ error: "Bildirishnomalar hozircha o‘chiq." }, { status: 409 });
  if (!(await checkRateLimit("push-subscribe", clientIp(request), 30, 60 * 60 * 1000))) return Response.json({ error: "Juda ko‘p urinish." }, { status: 429 });
  const body = await request.json().catch(() => null) as { subscription?: unknown; locale?: unknown } | null;
  const subscription = readSubscription(body?.subscription);
  if (!subscription) return Response.json({ error: "Obuna ma’lumoti noto‘g‘ri." }, { status: 400 });
  const locale = body?.locale === "ru" || body?.locale === "en" ? body.locale : "uz";
  const user = await getCurrentUser();
  const userId = user && user.role === "CUSTOMER" ? user.id : null;
  await prisma.pushSubscription.upsert({
    where: { endpoint: subscription.endpoint },
    create: { ...subscription, locale, userId },
    update: { p256dh: subscription.p256dh, auth: subscription.auth, locale, userId }
  });
  return Response.json({ ok: true, linked: Boolean(userId) });
}

/** Forgets this browser's push address (the browser proves it by knowing it). */
export async function DELETE(request: Request) {
  const body = await request.json().catch(() => null) as { endpoint?: unknown } | null;
  const endpoint = typeof body?.endpoint === "string" ? body.endpoint.slice(0, 1000) : "";
  if (!endpoint) return Response.json({ error: "Manzil ko‘rsatilmagan." }, { status: 400 });
  await prisma.pushSubscription.deleteMany({ where: { endpoint } });
  return Response.json({ ok: true });
}
