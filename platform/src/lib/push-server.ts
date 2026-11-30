import { after } from "next/server";
import webpush from "web-push";
import { prisma } from "./prisma";
import { isCustomerEvent, notificationLinks, notificationText, notificationView } from "./notifications";
import { pushAllowed } from "./push-rules";

/**
 * Phone and computer notifications (Web Push). Off unless the server has VAPID keys
 * (VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY and optionally VAPID_SUBJECT).
 *
 * Delivery works like an outbox: news is written as a Notification row as before, and shortly after the
 * request (once its transaction has committed) the rows not pushed yet are sent and marked, each once.
 * A row from a transaction that was rolled back never exists, so it is never pushed.
 */
export function pushPublicKey(): string | null {
  return process.env.VAPID_PUBLIC_KEY?.trim() || null;
}

let configured: boolean | null = null;
function configure(): boolean {
  if (configured !== null) return configured;
  const publicKey = pushPublicKey();
  const privateKey = process.env.VAPID_PRIVATE_KEY?.trim();
  if (!publicKey || !privateKey) return (configured = false);
  try {
    webpush.setVapidDetails(process.env.VAPID_SUBJECT?.trim() || "mailto:tecsecure.uz@gmail.com", publicKey, privateKey);
    return (configured = true);
  } catch (error) {
    console.error("Web Push keys are not valid", error instanceof Error ? error.message : "UnknownError");
    return (configured = false);
  }
}

const WINDOW_MS = 15 * 60 * 1000;
let running = false;

/** Sends the news not pushed yet (from the last 15 minutes), each exactly once. */
export async function flushPushOutbox(): Promise<void> {
  if (running || !configure()) return;
  running = true;
  try {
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
          await webpush.sendNotification({ endpoint: subscription.endpoint, keys: { p256dh: subscription.p256dh, auth: subscription.auth } }, body, { TTL: 24 * 60 * 60 });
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

/**
 * Asks for the outbox to be sent a moment after this request, when its transaction has committed.
 * Safe to call anywhere, any number of times; it costs nothing when push is not set up.
 */
export function schedulePushFlush(): void {
  if (!pushPublicKey()) return;
  const run = () => new Promise<void>(resolve => setTimeout(resolve, 1500)).then(flushPushOutbox);
  try {
    after(run);
  } catch {
    void run();
  }
}
