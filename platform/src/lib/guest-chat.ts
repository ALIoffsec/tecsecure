import { createHash, randomBytes } from "node:crypto";

/**
 * Guest chat: a visitor without an account writes to staff. The server makes a random key on the first message
 * and keeps it only in an HttpOnly cookie; the database keeps the key's SHA-256 hash. A conversation belongs to a
 * guest only while it has no account and its hash matches. Pure rules, tested alone.
 */
export const GUEST_CHAT_COOKIE = "tec_chat";
export const GUEST_CHAT_MAX_AGE = 90 * 24 * 60 * 60;
export const GUEST_NAME = "Mehmon";
export const GUEST_LIMITS = {
  newPerIpHour: 3,
  messagesPerIpHour: 30,
  messagesPerKeyHour: 20
} as const;

/** A fresh key: 32 random bytes, base64url (43 characters). */
export function newGuestKey(): string {
  return randomBytes(32).toString("base64url");
}

/** Only keys of the shape the server makes are looked up at all. */
export function isGuestKey(value: string | null | undefined): value is string {
  return typeof value === "string" && /^[A-Za-z0-9_-]{43}$/.test(value);
}

export function hashGuestKey(key: string): string {
  return createHash("sha256").update(key).digest("hex");
}

/** The cookie a guest gets with the answer to their first message (never on a page, which nginx may cache). */
export function guestCookie(key: string, secure = true): string {
  return `${GUEST_CHAT_COOKIE}=${key}; Path=/; Max-Age=${GUEST_CHAT_MAX_AGE}; HttpOnly; SameSite=Lax${secure ? "; Secure" : ""}`;
}

export function clearGuestCookie(secure = true): string {
  return `${GUEST_CHAT_COOKIE}=; Path=/; Max-Age=0; HttpOnly; SameSite=Lax${secure ? "; Secure" : ""}`;
}

/** The guest key from a Cookie header, if it has the right shape. */
export function guestKeyFrom(cookieHeader: string | null | undefined): string | null {
  for (const part of (cookieHeader ?? "").split(";")) {
    const [name, ...rest] = part.trim().split("=");
    if (name === GUEST_CHAT_COOKIE) {
      const value = rest.join("=");
      return isGuestKey(value) ? value : null;
    }
  }
  return null;
}

type Owned = { id: string; customerId: string | null; guestKeyHash: string | null };

/** A guest may read and write a conversation only when it has no account and both its id and hash match. */
export function guestOwns(conversation: Owned | null, id: string, keyHash: string | null): boolean {
  return Boolean(conversation && keyHash && conversation.id === id && conversation.customerId === null && conversation.guestKeyHash === keyHash);
}

/** On sign-in a customer takes over the guest conversation of their cookie, if nobody owns it yet. */
export function claimable(conversation: Owned | null, keyHash: string | null): boolean {
  return Boolean(conversation && keyHash && conversation.customerId === null && conversation.guestKeyHash === keyHash);
}

/** A write must come from this site: same-origin fetch metadata, or an Origin equal to the site's. */
export function sameSiteWrite(headers: Headers, origin: string): boolean {
  const site = headers.get("sec-fetch-site");
  if (site && site !== "same-origin") return false;
  const from = headers.get("origin");
  if (from) return from === origin;
  return site === "same-origin";
}
