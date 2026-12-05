import { escapeTelegramHtml, notifyStaffEvent } from "@/lib/telegram";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { PROMOTION_KEY, parsePromotion, promotionCost, promotionEnd } from "@/lib/marketplace";
import { changeShopBalance } from "@/lib/marketplace-server";
import { noStore, requireSellingShop } from "@/lib/shop-products-server";
import { formatMinor } from "@/lib/format";
import { isRepeatedPurchase, paidSlotFree } from "@/lib/product-top";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Context = { params: Promise<{ id: string }> };

/** Today's price list for paid placement; shops see it before they buy. */
export async function GET() {
  const seller = await requireSellingShop();
  if (seller instanceof Response) return seller;
  const record = await prisma.siteSetting.findUnique({ where: { key: PROMOTION_KEY }, select: { value: true } });
  return Response.json({ promotion: parsePromotion(record?.value), balanceMinor: seller.shop.balanceMinor }, { headers: noStore });
}

const schema = z.object({ days: z.number().int(), requestKey: z.string().trim().min(8).max(80).optional() }).strict();

/**
 * Puts a listing at the top, marked as advertising, for 7, 14 or 30 days. The price comes from the staff
 * setting and is taken from the shop's balance; a running placement is extended. Top places are limited:
 * the count is checked under a lock, so two shops cannot take the last place at once. A request key makes
 * a repeated tap (or a retry after a lost answer) charge only once.
 */
export async function POST(request: Request, context: Context) {
  const seller = await requireSellingShop();
  if (seller instanceof Response) return seller;
  const { id } = await context.params;
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return Response.json({ error: "Kunlar sonini tanlang." }, { status: 400 });
  const requestKey = parsed.data.requestKey ? `${seller.shop.id}:${parsed.data.requestKey}` : null;
  if (requestKey) {
    const done = await prisma.productPromotion.findUnique({ where: { requestKey }, select: { endsAt: true } });
    if (done) return Response.json({ promotedUntil: done.endsAt, balanceMinor: seller.shop.balanceMinor, costMinor: 0, repeated: true }, { headers: noStore });
  }
  const record = await prisma.siteSetting.findUnique({ where: { key: PROMOTION_KEY }, select: { value: true } });
  const settings = parsePromotion(record?.value);
  if (settings.pricePerDayMinor === null) return Response.json({ error: "Reklama hozircha yoqilmagan.", code: "PROMOTION_OFF" }, { status: 409 });
  const cost = promotionCost(settings, parsed.data.days);
  if (cost === null) return Response.json({ error: "7, 14 yoki 30 kunni tanlang.", code: "BAD_DAYS" }, { status: 400 });
  const repeated = async () => {
    const done = requestKey ? await prisma.productPromotion.findUnique({ where: { requestKey }, select: { endsAt: true } }) : null;
    const shop = await prisma.shop.findUnique({ where: { id: seller.shop.id }, select: { balanceMinor: true } });
    return Response.json({ promotedUntil: done?.endsAt ?? null, balanceMinor: shop?.balanceMinor ?? seller.shop.balanceMinor, costMinor: 0, repeated: true }, { headers: noStore });
  };
  const result = await prisma.$transaction(async (tx) => {
    // One placement decision at a time across all shops (the number of paid places is shared).
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext('product-promotion-slots'))`;
    // Checked again under the lock: a twin request that got here first has already bought it.
    if (requestKey && await tx.productPromotion.findUnique({ where: { requestKey }, select: { id: true } })) return { repeated: true } as const;
    const product = await tx.product.findFirst({ where: { id, shopId: seller.shop.id, status: "PUBLISHED" }, select: { id: true, name: true, promotedUntil: true } });
    if (!product) return { error: "Faqat sotuvdagi (tasdiqlangan va yoqilgan) mahsulotni reklama qilish mumkin.", status: 409 } as const;
    const now = new Date();
    const live = await tx.productPromotion.findMany({ where: { kind: "PAID", status: "ACTIVE", endsAt: { gt: now } }, select: { productId: true } });
    if (!paidSlotFree(live.map(item => item.productId), id, settings.maxSlots)) return { error: "Topdagi reklama joylari hozir band. Keyinroq urinib ko‘ring.", status: 409, code: "NO_SLOT" } as const;
    const startsAt = product.promotedUntil && product.promotedUntil > now ? product.promotedUntil : now;
    const until = promotionEnd(product.promotedUntil, parsed.data.days, now);
    const balance = await changeShopBalance(tx, seller.shop.id, -cost, { kind: "PROMOTION", productId: id, note: `${product.name} · ${parsed.data.days} kun`, actorId: seller.user.id });
    if (balance === null) return { error: `Balansda mablag‘ yetarli emas: kerak ${formatMinor(cost, "UZS")}.`, status: 409, code: "BALANCE_TOO_LOW" } as const;
    await tx.product.update({ where: { id }, data: { promotedUntil: until } });
    await tx.productPromotion.create({ data: { productId: id, kind: "PAID", startsAt, endsAt: until, paidMinor: cost, shopId: seller.shop.id, requestKey, createdById: seller.user.id } });
    await tx.auditLog.create({ data: { actorId: seller.user.id, action: "SHOP_PRODUCT_PROMOTED", entity: "Product", entityId: id, metadata: { days: parsed.data.days, cost, until: until.toISOString() } } });
    return { until, balance };
  }).catch((error: unknown) => {
    // A twin request with the same key won the race: answer as the same purchase, not with an error.
    if (isRepeatedPurchase(error)) return { repeated: true } as const;
    throw error;
  });
  if ("repeated" in result) return repeated();
  if ("error" in result) return Response.json({ error: result.error, ...("code" in result ? { code: result.code } : {}) }, { status: result.status });
  await notifyStaffEvent(`<b>📣 Reklama sotib olindi</b>
Do‘kon: ${escapeTelegramHtml(seller.shop.name)} · ${parsed.data.days} kun`, "shop");
  return Response.json({ promotedUntil: result.until, balanceMinor: result.balance, costMinor: cost }, { headers: noStore });
}
