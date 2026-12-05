/**
 * Connecting an OAuth login (Google, GitHub, Yandex, Microsoft) to the signed-in account. The settings page
 * first earns a short, signed intent (after the usual re-check), then starts the provider's sign-in; the
 * NextAuth callback sees the intent and links instead of signing in. Pure parts are tested alone.
 */
import { createHmac, timingSafeEqual } from "node:crypto";

export const OAUTH_LINK_COOKIE = "tecsecure-oauth-link";
export const OAUTH_LINK_SECONDS = 10 * 60;
export const OAUTH_PROVIDERS = ["google", "github", "yandex", "microsoft"] as const;

const sign = (payload: string, secret: string) => createHmac("sha256", secret).update(`oauth-link:${payload}`).digest("base64url");

export function linkIntent(userId: string, provider: string, secret: string, now = Date.now()): string {
  const payload = `${userId}.${provider}.${now + OAUTH_LINK_SECONDS * 1000}`;
  return `${payload}.${sign(payload, secret)}`;
}

/** The account and provider of a valid, unexpired intent, or null. */
export function readLinkIntent(value: string | undefined, secret: string, now = Date.now()): { userId: string; provider: string } | null {
  const parts = value?.split(".") ?? [];
  if (parts.length !== 4) return null;
  const [userId, provider, expires, mac] = parts;
  const expected = sign(`${userId}.${provider}.${expires}`, secret);
  if (mac.length !== expected.length || !timingSafeEqual(Buffer.from(mac), Buffer.from(expected))) return null;
  if (!/^\d+$/.test(expires) || Number(expires) < now) return null;
  return (OAUTH_PROVIDERS as readonly string[]).includes(provider) ? { userId, provider } : null;
}

export type LinkOutcome = "linked" | "already" | "merge" | "taken";
/** What connecting an OAuth login that may already belong to someone means. */
export function oauthLinkOutcome(currentUserId: string, holder: { id: string; role: string; active: boolean; deletedAt: Date | null } | null, currentRole: string): LinkOutcome {
  if (!holder || holder.deletedAt) return "linked";
  if (holder.id === currentUserId) return "already";
  // Another live customer account of the same person (they just proved this login): offer a merge.
  if (holder.role === "CUSTOMER" && holder.active && currentRole === "CUSTOMER") return "merge";
  return "taken";
}
