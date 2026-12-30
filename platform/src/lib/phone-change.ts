/**
 * Attaching a number to an account. Pure rules, tested without a database; api/account/phone applies them.
 *
 * A number reaches the account only after a code proves it: the code's target binds the account and the
 * number (otp.ts phoneVerifyTarget), and only then are `phone` and `phoneVerifiedAt` written together. Until
 * then the number waits in the code record and the account keeps whatever number it had.
 */
import { normalizePhone, type PhoneHolder } from "./phone";

/** Target of a profile check code: bound to the account and the number, so it proves nothing anywhere else. */
export const phoneVerifyTarget = (userId: string, phone: string) => `verify:${userId}:${phone}`;

export type AccountPhone = { phone: string | null; verified: boolean };

/** The account's stored number in the one spelling, or null when it is missing or not a Uzbek number. */
export function storedPhone(account: { phone: string | null }): string | null {
  return account.phone ? normalizePhone(account.phone) : null;
}

/**
 * The number a send or verify request is about: the one typed in the dialog, or (with nothing typed) the stored
 * number that was never proved. Null when there is nothing usable to prove.
 */
export function requestedPhone(typed: string | null | undefined, account: AccountPhone): string | null {
  if (typed && typed.trim()) return normalizePhone(typed);
  return !account.verified && account.phone ? normalizePhone(account.phone) : null;
}

/**
 * Whether sending a code to this number first needs the person to confirm it is them. Proving the number already
 * stored (typed earlier, before codes existed) does not: that number was saved with a confirmation then. Any
 * other number does, so a stolen session cannot attach its own number and sign in with it later.
 */
export function phoneChangeNeedsReauth(account: AccountPhone, phone: string): boolean {
  return storedPhone(account) !== phone;
}

/** The number in a profile save differs from the stored one: the profile form may not change it. */
export function profileChangesPhone(storedRaw: string | null, sent: string | null | undefined): boolean {
  if (sent === undefined) return false;
  const typed = sent?.trim() || null;
  if (!typed && !storedRaw) return false;
  if (!typed || !storedRaw) return true;
  return (normalizePhone(typed) ?? typed) !== (normalizePhone(storedRaw) ?? storedRaw);
}

export type PhoneAttach =
  | { kind: "attach" }
  /** The number is proved on exactly one other customer account of this person: offer to merge, move nothing. */
  | { kind: "merge"; otherId: string }
  /** The number is proved elsewhere and cannot be merged (staff on either side, several or blocked accounts). */
  | { kind: "elsewhere" };

/**
 * What a correct code leads to. A proved number belongs to one account and is never moved silently; a staff
 * account is never merged with anything.
 */
export function decidePhoneAttach(self: { id: string; role: string }, holders: PhoneHolder[]): PhoneAttach {
  const others = holders.filter(account => account.id !== self.id && !account.deletedAt && account.phoneVerifiedAt);
  if (!others.length) return { kind: "attach" };
  const other = others.length === 1 ? others[0] : null;
  if (self.role === "CUSTOMER" && other && other.role === "CUSTOMER" && other.active) return { kind: "merge", otherId: other.id };
  return { kind: "elsewhere" };
}

/** The proved number replaces another proved number: other sessions end and the owner is told. */
export function replacesProvedPhone(before: AccountPhone, phone: string): boolean {
  return before.verified && Boolean(before.phone) && normalizePhone(before.phone ?? "") !== phone;
}
