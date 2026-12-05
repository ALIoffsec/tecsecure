import type { Prisma } from "@prisma/client";
import { prisma } from "./prisma";
import { parsePromoSettings, phoneKey, PROMO_SETTING_KEY, redeemFirstPurchase, type PromoPort, type PromoScope, type PromoSettings, type RedeemInput } from "./promo-rules";

type Tx = Prisma.TransactionClient;

export async function loadPromoSettings(client: Pick<Tx, "siteSetting"> = prisma): Promise<PromoSettings> {
  const row = await client.siteSetting.findUnique({ where: { key: PROMO_SETTING_KEY }, select: { value: true } });
  return parsePromoSettings(row?.value);
}

/** The account's phone when it was verified (a code or a Telegram contact), else null. */
export async function verifiedPhoneOf(client: Pick<Tx, "user">, userId: string): Promise<string | null> {
  const user = await client.user.findUnique({ where: { id: userId }, select: { phone: true, phoneVerifiedAt: true } });
  return user?.phone && user.phoneVerifiedAt ? user.phone : null;
}

/** Purchases that make a person "not new": anything paid or waiting for payment that was not cancelled. */
async function countPurchases(client: Tx | typeof prisma, userIds: string[]): Promise<number> {
  if (userIds.length === 0) return 0;
  const [orders, services, learning, wallet, invoices] = await Promise.all([
    client.order.count({ where: { customerId: { in: userIds }, status: { not: "CANCELLED" } } }),
    client.serviceOrder.count({ where: { customerId: { in: userIds }, paymentStatus: { not: "CANCELLED" } } }),
    client.learningPurchase.count({ where: { userId: { in: userIds } } }),
    client.walletTransaction.count({ where: { userId: { in: userIds }, kind: { in: ["TEC_PURCHASE", "LEARNING_SUBSCRIPTION"] }, status: { in: ["APPROVED", "PENDING"] } } }),
    client.payment.count({ where: { submittedById: { in: userIds }, status: { in: ["PENDING", "VERIFIED"] } } })
  ]);
  return orders + services + learning + wallet + invoices;
}

async function accountsWithPhone(client: Tx | typeof prisma, userId: string, phone: string): Promise<string[]> {
  const others = await client.$queryRaw<{ id: string }[]>`
    SELECT "id" FROM "User" WHERE "phoneVerifiedAt" IS NOT NULL AND regexp_replace(COALESCE("phone", ''), '[^0-9]', '', 'g') = ${phone} LIMIT 50`;
  return [...new Set([userId, ...others.map((user) => user.id)])];
}

/** The database side of the redeem step. Locks are transaction advisory locks, released at commit or rollback. */
export function prismaPromoPort(tx: Tx): PromoPort {
  return {
    async lock(userId, phone) {
      // Always account first, then phone, so two redeems never wait on each other in opposite order.
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`promo:user:${userId}`}))`;
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`promo:phone:${phone}`}))`;
    },
    accountsWithPhone: (userId, phone) => accountsWithPhone(tx, userId, phone),
    countPurchases: (userIds) => countPurchases(tx, userIds),
    async hasActiveRedemption(userIds, phone) {
      return (await tx.promoRedemption.count({ where: { releasedAt: null, OR: [{ userId: { in: userIds } }, { phone }] } })) > 0;
    },
    async createRedemption(row) {
      await tx.promoRedemption.create({ data: row });
    }
  };
}

/** Redeems inside the caller's transaction, before the purchase row is written. */
export async function redeemPromo(tx: Tx, input: Omit<RedeemInput, "verifiedPhone">) {
  const verifiedPhone = await verifiedPhoneOf(tx, input.userId);
  return redeemFirstPurchase(prismaPromoPort(tx), { ...input, verifiedPhone });
}

/** Gives the code back when a purchase is cancelled before it was paid. */
export async function releasePromo(tx: Tx, orderRef: string): Promise<boolean> {
  const done = await tx.promoRedemption.updateMany({ where: { orderRef, releasedAt: null }, data: { releasedAt: new Date() } });
  return done.count > 0;
}

export type PromoStatus = {
  enabled: boolean;
  code: string;
  percent: number;
  maxMinor: number;
  scopes: Record<PromoScope, boolean>;
  /** null for guests (they see the offer and must sign in). */
  eligible: boolean | null;
  needsPhone: boolean;
};

/** What the promo card and the checkouts show for this visitor. The redeem step checks everything again. */
export async function promoStatusFor(userId: string | null): Promise<PromoStatus> {
  const settings = await loadPromoSettings();
  const base = { enabled: settings.enabled, code: settings.code, percent: settings.percent, maxMinor: settings.maxMinor, scopes: settings.scopes };
  if (!settings.enabled || !userId) return { ...base, eligible: null, needsPhone: false };
  const phone = phoneKey(await verifiedPhoneOf(prisma, userId));
  const accounts = phone.length >= 9 ? await accountsWithPhone(prisma, userId, phone) : [userId];
  const [purchases, used] = await Promise.all([
    countPurchases(prisma, accounts),
    prisma.promoRedemption.count({ where: { releasedAt: null, OR: [{ userId: { in: accounts } }, ...(phone ? [{ phone }] : [])] } })
  ]);
  const eligible = purchases === 0 && used === 0;
  return { ...base, eligible, needsPhone: eligible && phone.length < 9 };
}
