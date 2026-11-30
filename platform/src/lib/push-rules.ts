/**
 * Which news may reach a phone or computer as a notification. People switch groups on and off in their
 * settings; an empty setting means "everything". Pure, so it is tested alone.
 */
import type { CustomerEvent } from "./notifications";

export const PUSH_GROUPS = ["orders", "requests", "wallet", "messages", "learning", "shop"] as const;
export type PushGroup = (typeof PUSH_GROUPS)[number];

export const pushGroupOf: Record<CustomerEvent, PushGroup> = {
  ORDER_STATUS_CHANGED: "orders", ORDER_PAYMENT_CHANGED: "orders",
  SERVICE_REQUEST_STATUS_CHANGED: "requests", TRIAL_EXPIRING: "requests", TRIAL_EXPIRED: "requests",
  WALLET_APPROVED: "wallet", WALLET_REJECTED: "wallet", TEC_GIFT: "wallet",
  SUPPORT_MESSAGE_RECEIVED: "messages",
  ROLE_EXAM_PASSED: "learning", ROLE_EXAM_RESUBMIT: "learning",
  SHOP_APPROVE: "shop", SHOP_REJECT: "shop", SHOP_SUSPEND: "shop", SHOP_REACTIVATE: "shop", SHOP_ARCHIVED: "shop"
};

/** The stored setting, cleaned: known groups only. Null (never set) means every group is on. */
export function parsePushEvents(value: unknown): PushGroup[] | null {
  if (!Array.isArray(value)) return null;
  return PUSH_GROUPS.filter(group => value.includes(group));
}

/** Whether this kind of news may be pushed to this person. */
export function pushAllowed(setting: unknown, event: CustomerEvent): boolean {
  const groups = parsePushEvents(setting);
  return groups === null || groups.includes(pushGroupOf[event]);
}

/** A Web Push subscription as the browser hands it over; anything else is refused. */
export function readSubscription(value: unknown): { endpoint: string; p256dh: string; auth: string } | null {
  if (!value || typeof value !== "object") return null;
  const record = value as { endpoint?: unknown; keys?: { p256dh?: unknown; auth?: unknown } };
  const endpoint = typeof record.endpoint === "string" ? record.endpoint : "";
  const p256dh = typeof record.keys?.p256dh === "string" ? record.keys.p256dh : "";
  const auth = typeof record.keys?.auth === "string" ? record.keys.auth : "";
  // Push services answer on https only; the keys are short base64url strings.
  if (!/^https:\/\/[^\s]{10,900}$/.test(endpoint) || !/^[A-Za-z0-9_-]{40,200}$/.test(p256dh) || !/^[A-Za-z0-9_-]{8,60}$/.test(auth)) return null;
  return { endpoint, p256dh, auth };
}
