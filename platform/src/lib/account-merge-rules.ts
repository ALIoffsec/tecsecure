/**
 * One person, one account: the rules for folding a duplicate account ("drop") into the one that stays ("keep").
 * Pure, tested alone (account-merge-rules.test.ts, which also checks this map against prisma/schema.prisma so a
 * new table that points at a user cannot be forgotten). lib/account-merge.ts applies it in one transaction.
 */
import { exceedsWalletLimit } from "./wallet-rules";

export type MergeSide = {
  id: string;
  role: string;
  active: boolean;
  deletedAt: Date | null;
  twoFactor: boolean;
  shopOwner: boolean;
  walletBalanceMinor: number;
  rewardPoints: number;
  /** Money or work still moving on this account: a merge waits until it settles. */
  pendingWallet: number;
  openOrderPayments: number;
  openDisputes: number;
  pendingInvoicePayments: number;
  paymePending: number;
};

export type MergeBlocker =
  | "same" | "deleted" | "blocked" | "staff" | "shopOwner" | "twoFactor"
  | "pendingWallet" | "openOrderPayments" | "openDisputes" | "pendingInvoicePayments" | "paymePending" | "walletLimit";


/** Why these two accounts cannot be merged now; empty when they can. */
export function mergeBlockers(keep: MergeSide, drop: MergeSide): MergeBlocker[] {
  const blockers = new Set<MergeBlocker>();
  if (keep.id === drop.id) blockers.add("same");
  for (const side of [keep, drop]) {
    if (side.deletedAt) blockers.add("deleted");
    else if (!side.active) blockers.add("blocked");
    if (side.role !== "CUSTOMER") blockers.add("staff");
  }
  // A shop belongs to its owner's account; moving it is a separate, manual job.
  if (drop.shopOwner) blockers.add("shopOwner");
  // The second account is only proved by one sign-in method; with two-factor on, that is not enough.
  if (drop.twoFactor) blockers.add("twoFactor");
  for (const side of [keep, drop]) {
    if (side.pendingWallet > 0) blockers.add("pendingWallet");
    if (side.openOrderPayments > 0) blockers.add("openOrderPayments");
    if (side.openDisputes > 0) blockers.add("openDisputes");
    if (side.pendingInvoicePayments > 0) blockers.add("pendingInvoicePayments");
    if (side.paymePending > 0) blockers.add("paymePending");
  }
  if (exceedsWalletLimit(keep.walletBalanceMinor, Math.max(drop.walletBalanceMinor, 0))) blockers.add("walletLimit");
  return [...blockers];
}

/** The money and TEC that pass from drop to keep, each as one ledger line on both sides (never a bare sum). */
export function mergeTransfer(drop: Pick<MergeSide, "walletBalanceMinor" | "rewardPoints">): { walletMinor: number; tec: number } {
  return { walletMinor: Math.max(drop.walletBalanceMinor, 0), tec: Math.max(drop.rewardPoints, 0) };
}

type Subscription = { endsAt: Date } | null;
/** Two learning subscriptions cannot both stay (one per account): the one that runs longer does. */
export function subscriptionToKeep(keep: Subscription, drop: Subscription): "keep" | "drop" | "none" {
  if (!keep && !drop) return "none";
  if (!drop) return "keep";
  if (!keep) return "drop";
  return drop.endsAt.getTime() > keep.endsAt.getTime() ? "drop" : "keep";
}

/**
 * Every table that points at a user, and what a merge does with it. `unique` lists the other columns of a
 * unique key with the user column: a drop row that would clash with a keep row stays behind on the closed
 * account (keep's row wins; for learning progress the union of both is the larger progress).
 */
export type MergeMove = { model: string; column: string; unique?: string[] };
export const MERGE_MOVES: MergeMove[] = [
  { model: "Order", column: "customerId" },
  { model: "ServiceRequest", column: "customerId" },
  { model: "ServiceOrder", column: "customerId" },
  { model: "PromoRedemption", column: "userId" },
  { model: "Project", column: "customerId" },
  { model: "PortalConversation", column: "customerId" },
  { model: "Notification", column: "userId" },
  { model: "PushSubscription", column: "userId" },
  { model: "Payment", column: "submittedById" },
  { model: "ProductQuestion", column: "userId" },
  { model: "ProductReview", column: "userId", unique: ["productId"] },
  { model: "OrganizationMember", column: "userId", unique: ["organizationId"] },
  { model: "OAuthAccount", column: "userId" },
  { model: "LearningPurchase", column: "userId", unique: ["purchaseKey"] },
  { model: "LearningProgress", column: "userId", unique: ["moduleSlug", "sectionIndex"] },
  { model: "LearningModuleCompletion", column: "userId", unique: ["moduleSlug"] },
  { model: "LearningLabTask", column: "userId", unique: ["labSlug", "taskId"] },
  { model: "LearningLabCompletion", column: "userId", unique: ["labSlug"] },
  { model: "LearningExamAttempt", column: "userId" },
  { model: "LearningRoleExamAttempt", column: "userId" },
  { model: "LearningCertificate", column: "userId", unique: ["examSlug"] }
];

/** Links to a user that a merge leaves where they are, and why. */
export const MERGE_KEEPS: Record<string, string> = {
  "Session.userId": "drop's sessions are ended",
  "Shop.ownerId": "a shop owner cannot be merged (blocker)",
  "WalletTransaction.userId": "drop's ledger stays as history; the balance moves by MERGE_OUT/MERGE_IN lines",
  "WalletTransaction.reviewedById": "staff who reviewed it",
  "Payment.verifiedById": "staff who verified it",
  "LearningSubscription.userId": "one per account: the longer one stays (subscriptionToKeep)",
  "AuditLog.actorId": "history of who did what",
  "RequestStatusHistory.actorId": "history of who did what",
  "SubscriptionEvent.actorId": "history of who did what",
  "ServiceRequest.assigneeId": "the staff member looking after it (staff are never merged)",
  "PortalConversation.assigneeId": "the staff member looking after it (staff are never merged)",
  "RequestNote.authorId": "the staff member who wrote the internal note",
  "ServiceRequest.technicianId": "the technician who does the work (staff are never merged)",
  "CrmMember.userId": "a staff member's CRM role (staff are never merged)",
  "CrmTask.assigneeId": "the staff member the step is for (staff are never merged)",
  "CrmTask.createdById": "the staff member who planned the step"
};

/** The SQL that moves one table's rows from drop to keep, skipping rows that would break a unique key. */
export function moveSql(move: MergeMove): string {
  const table = `"${move.model}"`, column = `"${move.column}"`;
  if (!move.unique?.length) return `UPDATE ${table} SET ${column} = $1 WHERE ${column} = $2`;
  const same = move.unique.map(field => `k."${field}" IS NOT DISTINCT FROM ${table}."${field}"`).join(" AND ");
  return `UPDATE ${table} SET ${column} = $1 WHERE ${column} = $2 AND NOT EXISTS (SELECT 1 FROM ${table} k WHERE k.${column} = $1 AND ${same})`;
}

/** Words for each blocker, shown to the person or to staff. */
export const mergeBlockerText: Record<"uz" | "ru" | "en", Record<MergeBlocker, string>> = {
  uz: {
    same: "Bu bitta hisob.", deleted: "Hisoblardan biri o‘chirilgan.", blocked: "Hisoblardan biri bloklangan.", staff: "Xodim hisobini birlashtirib bo‘lmaydi.",
    shopOwner: "Ikkinchi hisob do‘kon egasi: uni birlashtirish uchun yordamga yozing.", twoFactor: "Ikkinchi hisobda ikki bosqichli kirish yoqilgan: avval o‘sha hisobda uni o‘chiring.",
    pendingWallet: "Hamyonda kutilayotgan so‘rov bor.", openOrderPayments: "Buyurtma to‘lovi tasdiqlanmagan yoki pul qaytarilishi kutilmoqda.", openDisputes: "Ochiq nizo bor.",
    pendingInvoicePayments: "Hisob-faktura to‘lovi tekshirilmoqda.", paymePending: "Payme to‘lovi tugallanmagan.", walletLimit: "Birlashgan hamyon balansi chegaradan oshadi."
  },
  ru: {
    same: "Это один и тот же аккаунт.", deleted: "Один из аккаунтов удалён.", blocked: "Один из аккаунтов заблокирован.", staff: "Аккаунт сотрудника объединять нельзя.",
    shopOwner: "Второй аккаунт — владелец магазина: для объединения напишите в поддержку.", twoFactor: "Во втором аккаунте включена двухэтапная защита: сначала отключите её там.",
    pendingWallet: "В кошельке есть ожидающая заявка.", openOrderPayments: "Оплата заказа не подтверждена или ожидается возврат.", openDisputes: "Есть открытый спор.",
    pendingInvoicePayments: "Оплата счёта на проверке.", paymePending: "Платёж Payme не завершён.", walletLimit: "Баланс объединённого кошелька превысит лимит."
  },
  en: {
    same: "This is the same account.", deleted: "One of the accounts is deleted.", blocked: "One of the accounts is blocked.", staff: "A staff account cannot be merged.",
    shopOwner: "The second account owns a shop: contact support to merge it.", twoFactor: "The second account has two-step sign-in on: turn it off there first.",
    pendingWallet: "A wallet request is still waiting.", openOrderPayments: "An order payment is unconfirmed or a refund is due.", openDisputes: "A dispute is open.",
    pendingInvoicePayments: "An invoice payment is being checked.", paymePending: "A Payme payment is not finished.", walletLimit: "The merged wallet would exceed the limit."
  }
};
