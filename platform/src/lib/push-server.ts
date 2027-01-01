import { after } from "next/server";
import webpush from "web-push";
import { getWebPushKeys } from "./integration-credentials";
import { prisma } from "./prisma";
import { isCustomerEvent, notificationLinks, notificationText, notificationView } from "./notifications";
import { pushAllowed } from "./push-rules";

/**
 * Phone and computer notifications (Web Push). The keys come from the server's settings (VAPID_PUBLIC_KEY,
 * VAPID_PRIVATE_KEY) when they are there; otherwise the site makes its own pair once and keeps it encrypted.
 *
 * Delivery works like an outbox: news is written as a Notification row as before, and shortly after the
 * request (once its transaction has committed) the rows not pushed yet are sent and marked, each once.
 * A row from a transaction that was rolled back never exists, so it is never pushed.
 */
let ready: string | null = null;
async function configure(): Promise<string | null> {
  if (ready) return ready;
  try {
    const publicKey = process.env.VAPID_PUBLIC_KEY?.trim(), privateKey = process.env.VAPID_PRIVATE_KEY?.trim();
    const keys = publicKey && privateKey ? { publicKey, privateKey } : await getWebPushKeys();
    webpush.setVapidDetails(process.env.VAPID_SUBJECT?.trim() || "mailto:tecsecure.uz@gmail.com", keys.publicKey, keys.privateKey);
    return (ready = keys.publicKey);
  } catch (error) {
    console.error("Web Push keys are not usable", error instanceof Error ? error.message : "UnknownError");
    return null;
  }
}

/** The public key browsers subscribe with; null when notifications cannot work on this server. */
export function pushPublicKey(): Promise<string | null> {
  return configure();
}

const WINDOW_MS = 15 * 60 * 1000;
let running = false;

/** Sends the news not pushed yet (from the last 15 minutes), each exactly once. */
export async function flushPushOutbox(): Promise<void> {
  if (running) return;
  running = true;
  try {
    if (!(await configure())) return;
    const rows = await prisma.notification.findMany({
      where: { pushedAt: null, channel: "IN_APP", userId: { not: null }, createdAt: { gte: new Date(Date.now() - WINDOW_MS) } },
      orderBy: { createdAt: "asc" }, take: 50,
      select: { id: true, userId: true, event: true, status: true, createdAt: true, payload: true, user: { select: { pushEvents: true, pushSubscriptions: { select: { id: true, endpoint: true, p256dh: true, auth: true, locale: true } } } } }
    });
    for (const row of rows) {
      // Claim the row first; another server process that got here too will find it taken.
      const claimed = await prisma.notification.updateMany({ where: { id: row.id, pushedAt: null }, data: { pushedAt: new Date() } });
      if (claimed.count !== 1 || !isCustomerEvent(row.event) || !row.user || !pushAllowed(row.user.pushEvents, row.event)) continue;
      const view = notificationView(row);
      if (!view) continue;
      for (const subscription of row.user.pushSubscriptions) {
        const locale = subscription.locale === "ru" || subscription.locale === "en" ? subscription.locale : "uz";
        const body = JSON.stringify({ title: "Tecsecure", body: notificationText(view, locale), url: notificationLinks[view.event], tag: row.event });
        try {
          await webpush.sendNotification({ endpoint: subscription.endpoint, keys: { p256dh: subscription.p256dh, auth: subscription.auth } }, body, { TTL: 24 * 60 * 60, urgency: "high" });
        } catch (error) {
          const status = (error as { statusCode?: number }).statusCode;
          // The browser dropped this address: forget it.
          if (status === 404 || status === 410) await prisma.pushSubscription.delete({ where: { id: subscription.id } }).catch(() => undefined);
          else console.error("Web Push failed", status ?? (error instanceof Error ? error.message : "UnknownError"));
        }
      }
    }
  } catch (error) {
    console.error("Web Push outbox failed", error instanceof Error ? error.message : "UnknownError");
  } finally {
    running = false;
  }
}

/** A trial notification to one device of this person: "sent", "unknown" (not registered), "expired" or the service's refusal. */
export async function pushTest(userId: string, endpoint: string): Promise<string> {
  if (!(await configure())) return "off";
  const device = await prisma.pushSubscription.findFirst({ where: { userId, endpoint } });
  if (!device) return "unknown";
  const text = { uz: "Bildirishnomalar ishlayapti.", ru: "Уведомления работают.", en: "Notifications work." }[device.locale === "ru" || device.locale === "en" ? device.locale : "uz"];
  try {
    await webpush.sendNotification({ endpoint: device.endpoint, keys: { p256dh: device.p256dh, auth: device.auth } }, JSON.stringify({ title: "Tecsecure", body: text, url: "/portal/messages", tag: "TEST" }), { TTL: 600, urgency: "high", timeout: 15000 });
    return "sent";
  } catch (error) {
    const status = (error as { statusCode?: number }).statusCode;
    console.error("Web Push test failed", status ?? (error instanceof Error ? error.message : "UnknownError"));
    if (status !== 404 && status !== 410) return `refused ${status ?? "network"}`;
    await prisma.pushSubscription.delete({ where: { id: device.id } }).catch(() => undefined);
    return "expired";
  }
}

/**
 * Asks for the outbox to be sent a moment after this request, when its transaction has committed.
 * Safe to call anywhere, any number of times.
 */
export function schedulePushFlush(): void {
  const run = () => new Promise<void>(resolve => setTimeout(resolve, 1500)).then(flushPushOutbox);
  try {
    after(run);
  } catch {
    void run();
  }
}
