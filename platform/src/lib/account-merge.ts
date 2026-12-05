/**
 * Folds a duplicate account into the one that stays, in one transaction with both rows locked: everything
 * that points at the person moves (lib/account-merge-rules.ts lists it), money and TEC pass by ledger lines,
 * sign-in links the staying account lacks move over, and the duplicate is closed like a deleted account.
 */
import { createHash, randomBytes } from "node:crypto";
import bcrypt from "bcryptjs";
import { Prisma } from "@prisma/client";
import { closeAccountInTx } from "./account-anonymize";
import { MERGE_MOVES, mergeBlockers, mergeTransfer, moveSql, subscriptionToKeep, type MergeBlocker, type MergeSide } from "./account-merge-rules";
import { prisma } from "./prisma";

type Tx = Prisma.TransactionClient;
export type MergeSummary = {
  keep: { id: string; name: string }; drop: { id: string; name: string };
  /** Rows moved per table (in the journal also their ids, for a manual restore if ever needed). */
  moved: Record<string, number>;
  walletMinor: number; tec: number; subscription: "keep" | "drop" | "none";
  /** Sign-in links that come over to keep: "telegram", "phone". */
  links: string[];
};
export type MergeResult = { ok: true; summary: MergeSummary } | { ok: false; blockers: MergeBlocker[] } | { ok: false; conflict: true };

async function sideOf(tx: Tx, userId: string): Promise<(MergeSide & { email: string; phone: string | null; phoneVerifiedAt: Date | null; telegramChatId: string | null }) | null> {
  const user = await tx.user.findUnique({
    where: { id: userId },
    select: { id: true, role: true, active: true, deletedAt: true, twoFactorEnabledAt: true, walletBalanceMinor: true, rewardPoints: true, email: true, phone: true, phoneVerifiedAt: true, telegramChatId: true, shop: { select: { id: true } } }
  });
  if (!user) return null;
  const project = { quotation: { project: { customerId: userId } } };
  const [pendingWallet, openOrderPayments, openDisputes, pendingInvoicePayments, paymePending] = await Promise.all([
    tx.walletTransaction.count({ where: { userId, status: "PENDING" } }),
    tx.order.count({ where: { customerId: userId, paymentStatus: { in: ["AWAITING_CONFIRMATION", "REFUND_DUE"] } } }),
    tx.shopOrder.count({ where: { order: { customerId: userId }, disputedAt: { not: null }, disputeResolvedAt: null } }),
    tx.payment.count({ where: { status: "PENDING", invoice: project } }),
    tx.paymeTransaction.count({ where: { state: 1, order: { customerId: userId } } })
  ]);
  return {
    id: user.id, role: user.role, active: user.active, deletedAt: user.deletedAt, twoFactor: Boolean(user.twoFactorEnabledAt), shopOwner: Boolean(user.shop),
    walletBalanceMinor: user.walletBalanceMinor, rewardPoints: user.rewardPoints, pendingWallet, openOrderPayments, openDisputes, pendingInvoicePayments, paymePending,
    email: user.email, phone: user.phone, phoneVerifiedAt: user.phoneVerifiedAt, telegramChatId: user.telegramChatId
  };
}

/** Whether these two may be merged now, without changing anything (for the offer and the admin tool). */
export async function mergeCheck(keepId: string, dropId: string): Promise<MergeBlocker[]> {
  return prisma.$transaction(async (tx) => {
    const [keep, drop] = await Promise.all([sideOf(tx, keepId), sideOf(tx, dropId)]);
    if (!keep || !drop) return ["deleted"];
    return mergeBlockers(keep, drop);
  });
}

/** Thrown inside a preview so the transaction rolls back after the real merge logic ran. */
class PreviewRollback extends Error {
  constructor(readonly result: MergeResult) { super("merge preview"); }
}

/** At most this many row ids per table go into the journal (counts are always complete). */
const JOURNAL_IDS = 1000;

/** The whole merge, inside the caller's transaction. Shared by the real merge and the preview. */
async function mergeInTx(tx: Tx, keepId: string, dropId: string, actorId: string, via: string, passwordHash: string): Promise<MergeResult> {
  // Both rows locked in a fixed order, so two merges of the same pair cannot cross.
  for (const id of [keepId, dropId].sort()) await tx.$queryRaw`SELECT id FROM "User" WHERE id = ${id} FOR UPDATE`;
  const [keep, drop] = await Promise.all([sideOf(tx, keepId), sideOf(tx, dropId)]);
  if (!keep || !drop) return { ok: false, blockers: ["deleted"] };
  const blockers = mergeBlockers(keep, drop);
  if (blockers.length) return { ok: false, blockers };
  const names = await tx.user.findMany({ where: { id: { in: [keepId, dropId] } }, select: { id: true, name: true } });
  const nameOf = (id: string) => names.find(item => item.id === id)?.name ?? "";

  const moved: Record<string, number> = {};
  const movedIds: Record<string, string[]> = {};
  for (const move of MERGE_MOVES) {
    const rows = await tx.$queryRawUnsafe<{ id: string }[]>(`${moveSql(move)} RETURNING "id"`, keepId, dropId);
    moved[move.model] = rows.length;
    if (rows.length) movedIds[move.model] = rows.slice(0, JOURNAL_IDS).map(row => row.id);
  }

  // One learning subscription per account: the longer one stays on keep.
  const [keepSub, dropSub] = await Promise.all([
    tx.learningSubscription.findUnique({ where: { userId: keepId }, select: { id: true, endsAt: true } }),
    tx.learningSubscription.findUnique({ where: { userId: dropId }, select: { id: true, endsAt: true } })
  ]);
  const subscription = subscriptionToKeep(keepSub, dropSub);
  if (subscription === "drop" && dropSub) {
    if (keepSub) await tx.learningSubscription.delete({ where: { id: keepSub.id } });
    await tx.learningSubscription.update({ where: { id: dropSub.id }, data: { userId: keepId } });
  }

  // Money and TEC: one ledger line on each side, never a bare sum.
  const transfer = mergeTransfer(drop);
  const reference = `MERGE-${dropId.slice(-8).toUpperCase()}`;
  if (transfer.walletMinor > 0 || transfer.tec > 0) {
    await tx.user.update({ where: { id: dropId }, data: { walletBalanceMinor: { decrement: transfer.walletMinor }, rewardPoints: { decrement: transfer.tec } } });
    await tx.user.update({ where: { id: keepId }, data: { walletBalanceMinor: { increment: transfer.walletMinor }, rewardPoints: { increment: transfer.tec } } });
    const details = `TEC: ${transfer.tec}`;
    await tx.walletTransaction.createMany({
      data: [
        { userId: dropId, kind: "MERGE_OUT", status: "APPROVED", amountMinor: transfer.walletMinor, reference, details, reviewedAt: new Date() },
        { userId: keepId, kind: "MERGE_IN", status: "APPROVED", amountMinor: transfer.walletMinor, reference, details, reviewedAt: new Date() }
      ]
    });
  }

  // Sign-in links keep lacks come over (freed on drop first: they are unique).
  const linkChanges: Prisma.UserUpdateInput = {};
  const links: string[] = [];
  if (!keep.telegramChatId && drop.telegramChatId) { linkChanges.telegramChatId = drop.telegramChatId; links.push("telegram"); }
  if (!keep.phoneVerifiedAt && drop.phoneVerifiedAt && drop.phone) { linkChanges.phone = drop.phone; linkChanges.phoneVerifiedAt = drop.phoneVerifiedAt; links.push("phone"); }
  if (links.length) {
    await tx.user.update({ where: { id: dropId }, data: { telegramChatId: null, telegramLinkToken: null, telegramLinkExpiresAt: null, phone: null, phoneVerifiedAt: null } });
    await tx.user.update({ where: { id: keepId }, data: linkChanges });
  }

  const summary: MergeSummary = { keep: { id: keepId, name: nameOf(keepId) }, drop: { id: dropId, name: nameOf(dropId) }, moved, walletMinor: transfer.walletMinor, tec: transfer.tec, subscription, links };
  // The journal: what moved (with row ids) and the closed account's details as they were, for a manual restore.
  const journal: Prisma.InputJsonObject = {
    dropId, via, moved, movedIds, walletMinor: transfer.walletMinor, tec: transfer.tec, reference, subscription, links,
    dropBefore: { name: nameOf(dropId), email: drop.email, phone: drop.phone, phoneVerifiedAt: drop.phoneVerifiedAt?.toISOString() ?? null, telegramChatId: drop.telegramChatId }
  };
  await closeAccountInTx(tx, { id: dropId, email: drop.email, phone: links.includes("phone") ? null : drop.phone }, passwordHash, actorId, { by: "merge", into: keepId });
  await tx.auditLog.create({ data: { actorId, action: "ACCOUNTS_MERGED", entity: "User", entityId: keepId, metadata: journal } });
  return { ok: true, summary };
}

const mergeOptions = { isolationLevel: Prisma.TransactionIsolationLevel.Serializable, timeout: 30_000 };

export async function mergeAccounts(keepId: string, dropId: string, actorId: string, via: string): Promise<MergeResult> {
  const passwordHash = await bcrypt.hash(randomBytes(32).toString("base64url"), 12);
  try {
    return await prisma.$transaction(tx => mergeInTx(tx, keepId, dropId, actorId, via, passwordHash), mergeOptions);
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2034") return { ok: false, conflict: true };
    throw error;
  }
}

/**
 * Dry run: the same merge, step by step, in a transaction that is then rolled back. Nothing is saved; the
 * summary shows exactly what a merge would do now (which account stays, rows per table, money and TEC).
 */
export async function mergePreview(keepId: string, dropId: string): Promise<MergeResult> {
  try {
    await prisma.$transaction(async tx => {
      throw new PreviewRollback(await mergeInTx(tx, keepId, dropId, keepId, "preview", "preview-not-a-hash"));
    }, mergeOptions);
    return { ok: false, conflict: true };
  } catch (error) {
    if (error instanceof PreviewRollback) return error.result;
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2034") return { ok: false, conflict: true };
    throw error;
  }
}

/* ---------- Merge offers ----------
 * Made when a sign-in method being connected (a number, a Telegram chat, an OAuth login) already belongs to
 * another live account and the person has just proved that method. Nothing moves yet: the person confirms on
 * the site (a signed-in person also passes the usual re-check). Valid 15 minutes, used once.
 */
const OFFER_MS = 15 * 60 * 1000;
const offerHash = (ticket: string) => createHash("sha256").update(`merge-offer:${ticket}`).digest("hex");
const offerTarget = (keepId: string, dropId: string) => `merge:${keepId}:${dropId}`;

export async function createMergeOffer(keepId: string, dropId: string, via: "phone" | "telegram" | "oauth" | "signin", db: Tx | typeof prisma = prisma): Promise<string> {
  const ticket = randomBytes(24).toString("base64url");
  await db.otpCode.updateMany({ where: { purpose: "MERGE_OFFER", target: offerTarget(keepId, dropId), consumedAt: null }, data: { consumedAt: new Date() } });
  await db.otpCode.create({ data: { purpose: "MERGE_OFFER", target: offerTarget(keepId, dropId), providerRef: via, codeHash: offerHash(ticket), expiresAt: new Date(Date.now() + OFFER_MS) } });
  return ticket;
}

type Offer = { id: string; keepId: string; dropId: string; via: string };
const parseOffer = (record: { id: string; target: string; providerRef: string | null } | null): Offer | null => {
  const [, keepId, dropId] = record?.target.split(":") ?? [];
  return record && keepId && dropId ? { id: record.id, keepId, dropId, via: record.providerRef ?? "" } : null;
};

/** The open offer behind a ticket (sign-in flow, nobody signed in yet). */
export async function offerByTicket(ticket: string): Promise<Offer | null> {
  return parseOffer(await prisma.otpCode.findFirst({ where: { purpose: "MERGE_OFFER", codeHash: offerHash(ticket), consumedAt: null, expiresAt: { gt: new Date() } }, select: { id: true, target: true, providerRef: true } }));
}

/** The newest open offer for a signed-in account that stays (settings flow). */
export async function offerForKeep(keepId: string): Promise<Offer | null> {
  return parseOffer(await prisma.otpCode.findFirst({ where: { purpose: "MERGE_OFFER", target: { startsWith: `merge:${keepId}:` }, consumedAt: null, expiresAt: { gt: new Date() } }, orderBy: { createdAt: "desc" }, select: { id: true, target: true, providerRef: true } }));
}

/** Spends an offer once; false when it was already used or expired. */
export async function spendOffer(id: string): Promise<boolean> {
  const spent = await prisma.otpCode.updateMany({ where: { id, purpose: "MERGE_OFFER", consumedAt: null, expiresAt: { gt: new Date() } }, data: { consumedAt: new Date() } });
  return spent.count === 1;
}

/**
 * Likely duplicates of one customer, for the admin tool: other live customer accounts with the same number
 * (typed or proved, in any spelling) or the same name and the same last four digits.
 */
export async function findDuplicates(customerId: string) {
  const customer = await prisma.user.findFirst({ where: { id: customerId, role: "CUSTOMER", deletedAt: null }, select: { id: true, name: true, phone: true, email: true } });
  if (!customer) return [];
  const digits = (customer.phone ?? "").replace(/\D/g, "");
  const tail = digits.slice(-9);
  const candidates = await prisma.user.findMany({
    where: {
      id: { not: customer.id }, role: "CUSTOMER", deletedAt: null,
      OR: [
        ...(tail.length === 9 ? [{ phone: { endsWith: tail.slice(-4) } }] : []),
        { name: { equals: customer.name, mode: "insensitive" as const } },
        { email: { equals: customer.email, mode: "insensitive" as const } }
      ]
    },
    take: 50,
    select: { id: true, name: true, email: true, phone: true, createdAt: true, phoneVerifiedAt: true, telegramChatId: true }
  });
  const tailOf = (phone: string | null) => (phone ?? "").replace(/\D/g, "").slice(-9);
  return candidates
    .map(candidate => {
      const samePhone = tail.length === 9 && tailOf(candidate.phone) === tail;
      const sameName = candidate.name.trim().toLowerCase() === customer.name.trim().toLowerCase();
      const reason = samePhone ? "phone" : sameName && tail.length === 9 && tailOf(candidate.phone).slice(-4) === tail.slice(-4) ? "namePhone" : candidate.email.toLowerCase() === customer.email.toLowerCase() ? "email" : null;
      return reason ? { id: candidate.id, name: candidate.name, email: candidate.email.endsWith(".invalid") ? null : candidate.email, phone: candidate.phone, createdAt: candidate.createdAt.toISOString(), telegram: Boolean(candidate.telegramChatId), reason } : null;
    })
    .filter((item): item is NonNullable<typeof item> => item !== null);
}

/* ---------- Preview before merge ----------
 * A merge is accepted only within 30 minutes after a dry run of the same pair, so nobody merges without having
 * seen what moves (the buttons follow this too). The mark is written after the rolled-back preview.
 */
const PREVIEW_MS = 30 * 60 * 1000;
const previewTarget = (keepId: string, dropId: string) => `merge-previewed:${keepId}:${dropId}`;

export async function markPreviewed(keepId: string, dropId: string): Promise<void> {
  await prisma.otpCode.create({ data: { purpose: "MERGE_PREVIEWED", target: previewTarget(keepId, dropId), codeHash: createHash("sha256").update(randomBytes(16)).digest("hex"), expiresAt: new Date(Date.now() + PREVIEW_MS) } });
}

export async function previewedRecently(keepId: string, dropId: string): Promise<boolean> {
  return Boolean(await prisma.otpCode.findFirst({ where: { purpose: "MERGE_PREVIEWED", target: previewTarget(keepId, dropId), consumedAt: null, expiresAt: { gt: new Date() } }, select: { id: true } }));
}
