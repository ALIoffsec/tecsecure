/**
 * Phone numbers as account identity. Pure functions only (no database), so the rules can be tested alone.
 *
 * A number counts for sign-in, password reset and code delivery only on an account where it was proved
 * (phoneVerifiedAt set). A number someone merely typed into a profile is ignored there, and its text stays.
 */

/** One spelling for a Uzbek mobile number, however it was typed: +998901234567. Null if it is not one. */
export function normalizePhone(input: string): string | null {
  const digits = input.replace(/\D/g, "");
  if (/^998\d{9}$/.test(digits)) return `+${digits}`;
  if (/^\d{9}$/.test(digits)) return `+998${digits}`;
  return null;
}

export type PhoneHolder = {
  id: string;
  role: string;
  active: boolean;
  deletedAt: Date | null;
  phone: string | null;
  phoneVerifiedAt: Date | null;
  telegramChatId?: string | null;
};

/**
 * Accounts that hold this number, proved or not (staff too: they sign in on the same page now). The email
 * address never counts as proof.
 */
export function phoneHolders<T extends PhoneHolder>(accounts: T[], phone: string): { verified: T[]; unverified: T[] } {
  const holders = accounts.filter(account => !account.deletedAt && account.phone !== null && normalizePhone(account.phone) === phone);
  return {
    verified: holders.filter(account => account.phoneVerifiedAt !== null),
    unverified: holders.filter(account => account.phoneVerifiedAt === null)
  };
}

export type PhoneSignIn =
  /** a) exactly one active account proved this number: sign in to it. */
  | { kind: "signIn"; userId: string }
  /** b) more than one account proved it: a person has to look. */
  | { kind: "review" }
  /** b2) the one account that proved it is blocked by staff: it stays blocked. */
  | { kind: "blocked" }
  /** c) nobody holds the number: a new account, proved now. */
  | { kind: "create" }
  /** d) only accounts where it was typed but never proved: ask before opening anything. */
  | { kind: "choose" };

/** What a correct sign-in code for this number leads to. */
export function decidePhoneSignIn(accounts: PhoneHolder[], phone: string): PhoneSignIn {
  const { verified, unverified } = phoneHolders(accounts, phone);
  if (verified.length === 1) return verified[0].active ? { kind: "signIn", userId: verified[0].id } : { kind: "blocked" };
  if (verified.length > 1) return { kind: "review" };
  return unverified.length ? { kind: "choose" } : { kind: "create" };
}

/**
 * The one account that may receive this number's codes in its own Telegram, be reset through it, or have
 * a Telegram chat linked by sharing it: a single active account that proved the number. Otherwise null.
 */
export function phoneOwner<T extends PhoneHolder>(accounts: T[], phone: string): T | null {
  const { verified } = phoneHolders(accounts, phone);
  return verified.length === 1 && verified[0].active ? verified[0] : null;
}

/** The last two digits, enough to narrow the search to a few rows that are then compared whole. */
export function phoneSearchSuffix(phone: string): string {
  return phone.replace(/\D/g, "").slice(-2);
}

/** A phone for display with the middle hidden: "+998 90 *** ** 12". Anything that is not an Uzbek mobile keeps only its last two digits. */
export function maskPhone(phone: string | null | undefined): string | null {
  if (!phone) return null;
  const digits = phone.replace(/\D/g, "");
  if (digits.length === 12 && digits.startsWith("998")) return `+998 ${digits.slice(3, 5)} *** ** ${digits.slice(-2)}`;
  return digits.length >= 4 ? `*** ${digits.slice(-2)}` : null;
}

/**
 * A person proved a number in Telegram (shared their own contact) for a sign-in, and that Telegram chat already
 * belongs to an account (one opened in the Mini App has no number). When no account proved the number yet, it is
 * put on that account, so the code signs the person in there instead of opening a second, empty account. This
 * was why Telegram accounts could not get back in on the site after signing out. Not when the account already
 * proved another number (that is a merge, with both accounts confirmed).
 */
export function attachProvedPhoneToChatAccount(chatAccount: (PhoneHolder & { phone: string | null }) | null, numberHasOwner: boolean): boolean {
  if (!chatAccount || numberHasOwner) return false;
  if (chatAccount.role !== "CUSTOMER" || !chatAccount.active || chatAccount.deletedAt) return false;
  return chatAccount.phoneVerifiedAt === null;
}

/**
 * On a sign-in, a person proved a number in Telegram and that Telegram chat belongs to a different live account
 * than the one that proved the number: the person controls both. Nothing moves and neither account is entered
 * on its own: the site offers to merge them (keep = the number's account). Returns the chat's account id, or null.
 */
export function telegramPhoneConflict(chatAccount: PhoneHolder | null, numberOwnerId: string | null): string | null {
  if (!chatAccount || !numberOwnerId || chatAccount.id === numberOwnerId) return null;
  if (chatAccount.role !== "CUSTOMER" || !chatAccount.active || chatAccount.deletedAt) return null;
  return chatAccount.id;
}

/** Staff may sign in with a phone code only when two-step sign-in is on: an SMS alone is too weak for the admin panel. */
export function phoneSignInAllowed(account: { role: string; twoFactor: boolean }): boolean {
  return account.role === "CUSTOMER" || account.twoFactor;
}

/**
 * A contact shared in the bot proves a number only when all of this holds: it came from the person's own
 * private chat (chat = sender), it is the sender's own contact (Telegram fills user_id only for that), it was
 * not forwarded from someone else, and its number is exactly the number typed on the site. A "Yes" button
 * alone never proves a number: it only links a Telegram chat. Pure, tested alone.
 */
export function contactProvesPhone(input: { chatId: string; fromId: number | undefined; contactUserId: number | undefined; contactPhone: string; forwarded: boolean; typedPhone: string }): boolean {
  if (input.forwarded || input.fromId === undefined || input.contactUserId === undefined) return false;
  if (String(input.fromId) !== input.chatId || input.contactUserId !== input.fromId) return false;
  const shared = normalizePhone(input.contactPhone);
  return shared !== null && shared === input.typedPhone;
}
