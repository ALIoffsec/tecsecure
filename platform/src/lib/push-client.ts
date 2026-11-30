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

/** Subscribes this browser (when allowed) and saves the address; the account is linked on the server. */
export async function syncPushSubscription(locale: string, publicKey?: string | null): Promise<boolean> {
  if (!pushSupported() || Notification.permission !== "granted") return false;
  const key = publicKey ?? await pushKey();
  if (!key) return false;
  const registration = await navigator.serviceWorker.ready;
  const subscription = await registration.pushManager.getSubscription() ?? await registration.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: keyBytes(key) });
  const response = await fetch("/api/push/subscribe", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ subscription: subscription.toJSON(), locale }) }).catch(() => null);
  return Boolean(response?.ok);
}

/**
 * Opens the browser's permission prompt. Call it straight from the click handler, before any await,
 * so the browser counts it as the visitor's own action. Then subscribes when allowed.
 */
export function askPushPermission(locale: string): Promise<NotificationPermission> {
  if (!pushSupported() || Notification.permission !== "default") return Promise.resolve(pushSupported() ? Notification.permission : "denied");
  try { window.localStorage.setItem(PUSH_ASKED_KEY, "1"); } catch { /* the choice still holds in the browser */ }
  return Notification.requestPermission().then(async permission => {
    if (permission === "granted") await syncPushSubscription(locale).catch(() => false);
    return permission;
  });
}
