/**
 * Who a sign-in identifier (Telegram chat, OAuth account, phone, email) belongs to, for every way in.
 *
 * A deleted account (deletedAt set) never keeps an identifier: when a sign-in meets one, its link is cut in the
 * same transaction and the sign-in goes on as if no account held it (a new account, or the usual choice).
 * Accounts deleted before account-anonymize cleared these fields are released here and by the data-fix
 * migration 20261206100000. A blocked account (active=false, not deleted) stays blocked and says so.
 */
import type { Prisma } from "@prisma/client";
import { prisma } from "./prisma";

type Db = Prisma.TransactionClient | typeof prisma;
export type Holder = { active: boolean; deletedAt: Date | null } | null | undefined;
export type HolderState = "none" | "deleted" | "blocked" | "ok";

/** What an account found by a sign-in identifier means for that sign-in. Pure. */
export function holderState(holder: Holder): HolderState {
  if (!holder) return "none";
  if (holder.deletedAt) return "deleted";
  return holder.active ? "ok" : "blocked";
}

/** Shown when a blocked account tries to sign in (translated on the client by lib/server-messages). */
export const BLOCKED_MESSAGE = "Hisob bloklangan. Yordamga yozing.";
export const blockedResponse = () => Response.json({ error: BLOCKED_MESSAGE, code: "ACCOUNT_BLOCKED" }, { status: 403 });

/** Cuts every sign-in link of a deleted account (no-op for a live one): Telegram, phone, OAuth. */
export async function releaseDeletedIdentity(db: Db, userId: string): Promise<void> {
  const released = await db.user.updateMany({
    where: { id: userId, deletedAt: { not: null } },
    data: { telegramChatId: null, telegramLinkToken: null, telegramLinkExpiresAt: null, phone: null, phoneVerifiedAt: null }
  });
  if (released.count) await db.oAuthAccount.deleteMany({ where: { userId } });
}

/** Frees a Telegram chat held by a deleted account, so the chat can open or join a live one. */
export async function releaseDeletedTelegram(db: Db, chatId: string): Promise<void> {
  await db.user.updateMany({ where: { telegramChatId: chatId, deletedAt: { not: null } }, data: { telegramChatId: null, telegramLinkToken: null, telegramLinkExpiresAt: null } });
}
