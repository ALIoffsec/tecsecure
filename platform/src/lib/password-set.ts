/**
 * "Set a password" for accounts whose password nobody chose (opened by Telegram, phone or OAuth). Pure, tested
 * alone (password-set.test.ts); app/api/auth/password applies it.
 *
 * No old password is asked (there is none); the person confirms it is them with the usual re-check
 * (code to Telegram, phone or a recent sign-in). Email and password sign-in needs a real address that was
 * proved with a code, so a stand-in address must first be replaced and confirmed.
 */
export type PasswordSetSubject = { passwordSet: boolean; email: string; emailVerifiedAt: Date | null };
export type PasswordSetState = "change" | "set" | "needsEmail" | "needsEmailCheck";

export const isStandInEmail = (email: string) => email.toLowerCase().endsWith(".invalid");

/** What the settings show on the password row, and whether the server accepts a new password without the old one. */
export function passwordSetState(account: PasswordSetSubject): PasswordSetState {
  if (account.passwordSet) return "change";
  if (isStandInEmail(account.email)) return "needsEmail";
  if (!account.emailVerifiedAt) return "needsEmailCheck";
  return "set";
}

/** Where a check code for an address goes: bound to the account and the address, so it proves nothing elsewhere. */
export const emailVerifyTarget = (userId: string, email: string) => `verify-email:${userId}:${email.toLowerCase()}`;
