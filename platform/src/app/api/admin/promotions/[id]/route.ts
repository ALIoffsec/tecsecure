import { revalidatePath } from "next/cache";
import { isResponse, requireAdminApi, requireModuleApi } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { changeShopBalance } from "@/lib/marketplace-server";
import { promotionRefund } from "@/lib/product-top";
import { notifyShopOwner } from "@/lib/shop-server";
import { formatMinor } from "@/lib/format";

export const runtime = "nodejs";

type Context = { params: Promise<{ id: string }> };

/**
 * Ends a placement. A pin is simply removed (product staff). Cancelling a paid one moves money, so it is
 * for ADMIN and FOUNDER only: the row is locked, it must still be active, the unused days are returned to
 * the shop's balance in the same transaction and the product's advertising mark follows what remains.
 * Repeating the call changes nothing (the row is no longer active).
 */
export async function DELETE(_request: Request, context: Context) {
  const { id } = await context.params;
  const placement = await prisma.productPromotion.findUnique({ where: { id }, select: { kind: true } });
  if (!placement) return Response.json({ error: "Topilmadi." }, { status: 404 });
  const actor = placement.kind === "PAID" ? await requireAdminApi() : await requireModuleApi("PRODUCTS");
  if (isResponse(actor)) return actor;
  const result = await prisma.$transaction(async tx => {
    const locked = await tx.$queryRaw<{ id: string }[]>`SELECT id FROM "ProductPromotion" WHERE id = ${id} AND status = 'ACTIVE' FOR UPDATE`;
    if (!locked.length) return null;
    const row = await tx.productPromotion.findUniqueOrThrow({ where: { id }, select: { kind: true, productId: true, shopId: true, paidMinor: true, refundedMinor: true, startsAt: true, endsAt: true, product: { select: { name: true } } } });
    const now = new Date();
    const refund = row.kind === "PAID" && row.shopId && row.endsAt ? promotionRefund(row.paidMinor - row.refundedMinor, row.startsAt, row.endsAt, now) : 0;
    await tx.productPromotion.update({ where: { id }, data: { status: "CANCELLED", cancelledAt: now, cancelledById: actor.id, refundedMinor: { increment: refund } } });
    if (refund > 0 && row.shopId) await changeShopBalance(tx, row.shopId, refund, { kind: "PROMOTION_REFUND", productId: row.productId, note: `${row.product.name} · reklama bekor qilindi`, actorId: actor.id });
    if (row.kind === "PAID") {
      // The advertising mark lasts as long as the paid placements still running for this product.
      const rest = await tx.productPromotion.aggregate({ where: { productId: row.productId, kind: "PAID", status: "ACTIVE", endsAt: { gt: now } }, _max: { endsAt: true } });
      await tx.product.update({ where: { id: row.productId }, data: { promotedUntil: rest._max.endsAt ?? null } });
    }
    await tx.auditLog.create({ data: { actorId: actor.id, action: row.kind === "PAID" ? "PRODUCT_AD_CANCELLED" : "PRODUCT_UNPINNED", entity: "ProductPromotion", entityId: id, metadata: { productId: row.productId, refundMinor: refund } } });
    const owner = row.shopId ? await tx.shop.findUnique({ where: { id: row.shopId }, select: { ownerId: true } }) : null;
    return { refund, ownerId: owner?.ownerId ?? null, name: row.product.name };
  });
  if (!result) return Response.json({ error: "Bu joylashtirish allaqachon tugagan." }, { status: 409 });
  if (result.ownerId) await notifyShopOwner(result.ownerId, `ℹ️ <b>Reklama bekor qilindi</b>: ${result.name.replace(/[<>&]/g, "")}${result.refund > 0 ? `\nQaytarildi: ${formatMinor(result.refund, "UZS")}` : ""}`);
  revalidatePath("/");
  return Response.json({ ok: true, refundMinor: result.refund });
}
