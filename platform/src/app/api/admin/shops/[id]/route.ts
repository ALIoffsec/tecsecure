import { requireAdminApi } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { z } from "zod";
import { nextShopStatus, removalConfirmed, shopRemoval, shopReviewSchema, type ShopHistory } from "@/lib/shops";
import { notifyShopOwner } from "@/lib/shop-server";
import { syncShopProducts } from "@/lib/marketplace-server";
import { escapeTelegramHtml } from "@/lib/telegram";
import { schedulePushFlush } from "@/lib/push-server";

export const runtime = "nodejs";

type Context = { params: Promise<{ id: string }> };

const ownerMessages: Record<string, (note: string | null) => string> = {
  APPROVE: () => "✅ <b>Do‘koningiz tasdiqlandi.</b>\nEndi kabinetda mahsulot va narx qo‘sha olasiz.",
  REJECT: note => `❌ <b>Do‘kon arizasi rad etildi.</b>${note ? `\nSabab: ${escapeTelegramHtml(note)}` : ""}\nMa’lumotlarni tuzatib, kabinetdan qayta yuborishingiz mumkin.`,
  SUSPEND: note => `⏸ <b>Do‘koningiz vaqtincha to‘xtatildi.</b>${note ? `\nSabab: ${escapeTelegramHtml(note)}` : ""}\nMahsulotlaringiz saytda ko‘rinmaydi.`,
  REACTIVATE: () => "▶️ <b>Do‘koningiz qayta ishga tushirildi.</b>"
};

/** Staff decide on a shop: approve, reject with a reason, suspend, bring back, or change its commission. */
export async function PATCH(request: Request, context: Context) {
  const actor = await requireAdminApi();
  if (actor instanceof Response) return actor;
  const { id } = await context.params;
  let body: unknown;
  try { body = await request.json(); } catch {
    return Response.json({ error: "So‘rov JSON formatida bo‘lishi kerak." }, { status: 400 });
  }
  const parsed = shopReviewSchema.safeParse(body);
  if (!parsed.success) return Response.json({ error: "Qaror ma’lumotlari noto‘g‘ri.", details: parsed.error.flatten() }, { status: 400 });
  const shop = await prisma.shop.findUnique({ where: { id }, select: { id: true, status: true, ownerId: true } });
  if (!shop) return Response.json({ error: "Do‘kon topilmadi." }, { status: 404 });
  const { action, note, commissionPercent, referralCommissionPercent } = parsed.data;
  const status = nextShopStatus(shop.status, action);
  if (!status) return Response.json({ error: "Bu holatdagi do‘konga bu amalni qo‘llab bo‘lmaydi.", code: "BAD_TRANSITION" }, { status: 409 });
  const updated = await prisma.$transaction(async (tx) => {
    const result = await tx.shop.update({
      where: { id },
      data: {
        status,
        ...(action === "APPROVE" ? { approvedAt: new Date(), reviewNote: null } : {}),
        ...(action === "REJECT" || action === "SUSPEND" ? { reviewNote: note ?? null } : {}),
        ...(commissionPercent !== undefined ? { commissionPercent } : {}),
        ...(referralCommissionPercent !== undefined ? { referralCommissionPercent } : {})
      }
    });
    // Suspending hides every listing; reactivating brings back the approved ones the shop has switched on.
    if (status !== shop.status) await syncShopProducts(tx, { shopId: id });
    await tx.auditLog.create({
      data: { actorId: actor.id, action: `SHOP_${action}`, entity: "Shop", entityId: id, metadata: { from: shop.status, to: status, commissionPercent, referralCommissionPercent, note: note ?? null } }
    });
    if (action !== "UPDATE") {
      schedulePushFlush();
      await tx.notification.create({ data: { userId: shop.ownerId, channel: "IN_APP", event: `SHOP_${action}`, status: "UNREAD", payload: { shopId: id, note: note ?? null } } });
    }
    return result;
  });
  if (action !== "UPDATE") await notifyShopOwner(shop.ownerId, ownerMessages[action](note ?? null));
  return Response.json({ shop: updated });
}

type Tx = Parameters<Parameters<typeof prisma.$transaction>[0]>[0];

/** Everything a shop has behind it, counted inside the caller's transaction. */
async function shopHistory(tx: Tx, id: string, balanceMinor: number): Promise<ShopHistory> {
  const [shopOrders, activeOrders, openDisputes, ledgerEntries, payouts, pendingPayouts, uncreditedOrders] = await Promise.all([
    tx.shopOrder.count({ where: { shopId: id } }),
    tx.shopOrder.count({ where: { shopId: id, status: { notIn: ["DELIVERED", "CANCELLED"] } } }),
    tx.shopOrder.count({ where: { shopId: id, disputedAt: { not: null }, disputeResolution: null } }),
    tx.shopLedgerEntry.count({ where: { shopId: id } }),
    tx.shopPayout.count({ where: { shopId: id } }),
    tx.shopPayout.count({ where: { shopId: id, status: "REQUESTED" } }),
    tx.shopOrder.count({ where: { shopId: id, status: "DELIVERED", creditedAt: null, OR: [{ disputeResolution: null }, { disputeResolution: { not: "REFUNDED" } }] } })
  ]);
  return { shopOrders, activeOrders, openDisputes, ledgerEntries, payouts, pendingPayouts, uncreditedOrders, balanceMinor };
}

const removalRefusals = {
  ARCHIVED: "Do‘kon allaqachon arxivlangan.",
  ACTIVE_ORDERS: "Do‘konda yakunlanmagan buyurtmalar bor. Avval ularni yakunlang yoki bekor qiling.",
  OPEN_DISPUTES: "Do‘konda hal qilinmagan nizolar bor.",
  UNPAID: "Do‘kon balansida pul yoki kutilayotgan to‘lov so‘rovi bor. Avval hisob-kitobni yoping."
} as const;

/** What removing this shop would do (delete or archive), or why it is refused, before staff confirm. */
export async function GET(_request: Request, context: Context) {
  const actor = await requireAdminApi();
  if (actor instanceof Response) return actor;
  const { id } = await context.params;
  const shop = await prisma.shop.findUnique({ where: { id }, select: { status: true, balanceMinor: true, name: true, _count: { select: { products: true } } } });
  if (!shop) return Response.json({ error: "Do‘kon topilmadi." }, { status: 404 });
  const history = await prisma.$transaction(tx => shopHistory(tx, id, shop.balanceMinor));
  const plan = shopRemoval(shop.status, history);
  return Response.json({ plan, history, products: shop._count.products, refusal: plan.ok ? null : removalRefusals[plan.reason] });
}

const removeSchema = z.object({ confirmName: z.string().max(200) });

/**
 * Removes a shop (ADMIN or FOUNDER only). With no history it is deleted with its products; with history
 * it is archived: closed, its products hidden, the owner shut out, orders and money records kept. The
 * shop row is locked and its history counted again inside the transaction, so a sale that lands at the
 * same moment cannot be lost.
 */
export async function DELETE(request: Request, context: Context) {
  const actor = await requireAdminApi();
  if (actor instanceof Response) return actor;
  const { id } = await context.params;
  let body: unknown;
  try { body = await request.json(); } catch { body = null; }
  const parsed = removeSchema.safeParse(body);
  if (!parsed.success) return Response.json({ error: "Do‘kon nomini yozing." }, { status: 400 });
  const result = await prisma.$transaction(async (tx) => {
    const locked = await tx.$queryRaw<{ id: string }[]>`SELECT id FROM "Shop" WHERE id = ${id} FOR UPDATE`;
    if (!locked.length) return { status: 404 as const, error: "Do‘kon topilmadi." };
    const shop = await tx.shop.findUniqueOrThrow({ where: { id }, select: { name: true, status: true, ownerId: true, balanceMinor: true } });
    if (!removalConfirmed(shop.name, parsed.data.confirmName)) return { status: 400 as const, error: "Do‘kon nomi mos kelmadi." };
    const plan = shopRemoval(shop.status, await shopHistory(tx, id, shop.balanceMinor));
    if (!plan.ok) return { status: 409 as const, error: removalRefusals[plan.reason], code: plan.reason };
    if (plan.kind === "DELETE") {
      const products = await tx.product.deleteMany({ where: { shopId: id } });
      await tx.shop.delete({ where: { id } });
      await tx.auditLog.create({ data: { actorId: actor.id, action: "SHOP_DELETED", entity: "Shop", entityId: id, metadata: { name: shop.name, ownerId: shop.ownerId, products: products.count } } });
    } else {
      await tx.shop.update({ where: { id }, data: { status: "ARCHIVED", archivedAt: new Date() } });
      await syncShopProducts(tx, { shopId: id });
      await tx.auditLog.create({ data: { actorId: actor.id, action: "SHOP_ARCHIVED", entity: "Shop", entityId: id, metadata: { name: shop.name, from: shop.status } } });
      schedulePushFlush();
      await tx.notification.create({ data: { userId: shop.ownerId, channel: "IN_APP", event: "SHOP_ARCHIVED", status: "UNREAD", payload: { shopId: id } } });
    }
    return { status: 200 as const, kind: plan.kind, ownerId: shop.ownerId };
  });
  if (result.status !== 200) return Response.json({ error: result.error, ...("code" in result ? { code: result.code } : {}) }, { status: result.status });
  if (result.kind === "ARCHIVE") await notifyShopOwner(result.ownerId, "🗄 <b>Do‘koningiz yopildi.</b>\nMahsulotlaringiz saytdan olindi. Buyurtma va to‘lov tarixi saqlanadi.");
  return Response.json({ ok: true, kind: result.kind });
}
