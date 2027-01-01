/**
 * Phone/computer notifications in the browser. The permission prompt is only ever opened from a click
 * the visitor made (the cookie panel's "Accept" or the settings button), never by itself, and never again
 * once the browser said no.
 */
export const PUSH_ASKED_KEY = "tecsecure-push-asked";

export function pushSupported(): boolean {
  return typeof window !== "undefined" && "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;
}

/** iPhone and iPad allow web notifications only for a site added to the Home Screen. */
export function iosNeedsHomeScreen(): boolean {
  if (typeof window === "undefined") return false;
  const ios = /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  const standalone = window.matchMedia?.("(display-mode: standalone)").matches || (navigator as Navigator & { standalone?: boolean }).standalone === true;
  return ios && !standalone;
}

export async function pushKey(): Promise<string | null> {
  const response = await fetch("/api/push/key", { cache: "no-store" }).catch(() => null);
  const data = await response?.json().catch(() => null) as { publicKey?: string | null } | null;
  return data?.publicKey ?? null;
}

function keyBytes(base64url: string): Uint8Array<ArrayBuffer> {
  const padded = `${base64url}${"=".repeat((4 - (base64url.length % 4)) % 4)}`.replace(/-/g, "+").replace(/_/g, "/");
  const raw = atob(padded);
  const bytes = new Uint8Array(new ArrayBuffer(raw.length));
  for (let index = 0; index < raw.length; index += 1) bytes[index] = raw.charCodeAt(index);
  return bytes;
}

/** The working registration; asked for again here, since the one made on page load may have failed. */
async function worker(): Promise<ServiceWorkerRegistration> {
  await navigator.serviceWorker.register("/sw.js");
  return Promise.race([
    navigator.serviceWorker.ready,
    new Promise<never>((_, reject) => setTimeout(() => reject(new Error("service worker did not start")), 15_000))
  ]);
}

const sameKey = (saved: ArrayBuffer | null | undefined, key: Uint8Array) => {
  if (!saved) return true;
  const bytes = new Uint8Array(saved);
  return bytes.length === key.length && bytes.every((byte, index) => byte === key[index]);
};

/**
 * Subscribes this browser (when allowed) and saves the address; the account is linked on the server.
 * Gives the saved address back, or throws with the reason.
 */
export async function connectPush(locale: string): Promise<string> {
  if (!pushSupported() || Notification.permission !== "granted") throw new Error("not allowed");
  const publicKey = await pushKey();
  if (!publicKey) throw new Error("no key");
  const key = keyBytes(publicKey), registration = await worker();
  let subscription = await registration.pushManager.getSubscription();
  // An address made with an older key is refused by the push service: make a new one.
  if (subscription && !sameKey(subscription.options?.applicationServerKey, key)) { await subscription.unsubscribe(); subscription = null; }
  subscription ??= await registration.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: key });
  const response = await fetch("/api/push/subscribe", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ subscription: subscription.toJSON(), locale }) });
  if (!response.ok) throw new Error(`not saved (${response.status})`);
  return subscription.endpoint;
}

export async function syncPushSubscription(locale: string): Promise<boolean> {
  try { await connectPush(locale); return true; } catch (error) { console.warn("Notifications are not connected", error); return false; }
}

/** Connects this device and sends it a trial notification: the server's answer. */
export async function testPush(locale: string): Promise<string> {
  const endpoint = await connectPush(locale);
  const response = await fetch("/api/push/test", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ endpoint }) });
  const data = await response.json().catch(() => null) as { result?: string; error?: string } | null;
  // The push service forgot this address: drop it here too, so the next try makes a new one.
  if (data?.result === "expired") await (await navigator.serviceWorker.ready).pushManager.getSubscription().then(old => old?.unsubscribe()).catch(() => undefined);
  return data?.result ?? data?.error ?? String(response.status);
}

/**
 * Opens the browser's permission prompt. Call it straight from the click handler, before any await,
 * so the browser counts it as the visitor's own action. Then subscribes when allowed.
 */
export function askPushPermission(locale: string): Promise<NotificationPermission> {
  if (!pushSupported() || Notification.permission !== "default") return Promise.resolve(pushSupported() ? Notification.permission : "denied");
  try { window.localStorage.setItem(PUSH_ASKED_KEY, "1"); } catch { /* the choice still holds in the browser */ }
  return Notification.requestPermission().then(async permission => {
    if (permission === "granted") await syncPushSubscription(locale);
    return permission;
  });
}
