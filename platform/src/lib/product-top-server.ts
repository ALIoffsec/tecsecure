import { prisma } from "./prisma";
import { combineTop, mixedOrder, rankAutomatic, type Placement } from "./product-top";
import { PROMOTION_KEY, parsePromotion } from "./marketplace";

/**
 * The automatic ranking is worked out at most once a day and kept in a site setting, so pages only read
 * it. There is no scheduler on the server: the first page that needs it after a day recomputes it.
 */
const TOP_CACHE_KEY = "productTopCache";
const DAY_MS = 24 * 60 * 60 * 1000;

async function computeAutomatic(now: Date): Promise<string[]> {
  const since = new Date(now.getTime() - 30 * DAY_MS);
  const [products, sales] = await Promise.all([
    prisma.product.findMany({ where: { status: "PUBLISHED" }, select: { id: true, viewCount: true, stockStatus: true, stockQuantity: true, createdAt: true } }),
    // Units sold in the last 30 days, from orders that were not cancelled.
    prisma.orderItem.groupBy({ by: ["productId"], where: { productId: { not: null }, order: { createdAt: { gte: since }, status: { not: "CANCELLED" } } }, _sum: { quantity: true } })
  ]);
  const sold = new Map(sales.map(row => [row.productId as string, row._sum.quantity ?? 0]));
  return rankAutomatic(products.map(product => ({
    id: product.id, sales30: sold.get(product.id) ?? 0, views: product.viewCount,
    inStock: product.stockStatus === "IN_STOCK" || (product.stockQuantity ?? 0) > 0, createdAt: product.createdAt
  })), now);
}

/** The automatic ranking of every product on sale, at most a day old. */
export async function automaticTop(now = new Date()): Promise<string[]> {
  const record = await prisma.siteSetting.findUnique({ where: { key: TOP_CACHE_KEY }, select: { value: true } }).catch(() => null);
  try {
    const cached = record ? JSON.parse(record.value) as { computedAt?: string; ids?: unknown } : null;
    if (cached?.computedAt && Array.isArray(cached.ids) && now.getTime() - new Date(cached.computedAt).getTime() < DAY_MS) return cached.ids.filter((id): id is string => typeof id === "string");
  } catch { /* a broken cache is simply recomputed */ }
  const ids = await computeAutomatic(now);
  const value = JSON.stringify({ computedAt: now.toISOString(), ids });
  await prisma.siteSetting.upsert({ where: { key: TOP_CACHE_KEY }, create: { key: TOP_CACHE_KEY, value }, update: { value } }).catch(() => undefined);
  return ids;
}

/** Paid placements whose time is over stop counting (the product's advertising mark goes with them). */
export async function endExpiredPromotions(now = new Date()) {
  await prisma.productPromotion.updateMany({ where: { status: "ACTIVE", endsAt: { lte: now } }, data: { status: "ENDED" } }).catch(() => undefined);
}

/** The shop's default order for a set of products: top placements, then a popularity-weighted shuffle fixed by the seed. */
export async function recommendedOrder(candidates: string[], seed: string, now = new Date()): Promise<{ id: string; paid: boolean }[]> {
  await endExpiredPromotions(now);
  const [placements, automatic, setting] = await Promise.all([
    prisma.productPromotion.findMany({ where: { status: "ACTIVE", productId: { in: candidates } }, select: { productId: true, kind: true, rank: true, startsAt: true, endsAt: true, status: true } }).catch(() => [] as Placement[]),
    automaticTop(now),
    prisma.siteSetting.findUnique({ where: { key: PROMOTION_KEY }, select: { value: true } })
  ]);
  return mixedOrder(placements as Placement[], automatic, candidates, parsePromotion(setting?.value).maxSlots, now, seed);
}

/**
 * The top order for a set of products (for example one catalogue filter): paid placements (within the
 * paid slots), then pinned, then the automatic ranking, each product once.
 */
export async function topOrder(candidates: Set<string>, now = new Date()): Promise<{ id: string; paid: boolean }[]> {
  await endExpiredPromotions(now);
  const [placements, automatic, setting] = await Promise.all([
    prisma.productPromotion.findMany({ where: { status: "ACTIVE", productId: { in: [...candidates] } }, select: { productId: true, kind: true, rank: true, startsAt: true, endsAt: true, status: true } }).catch(() => [] as Placement[]),
    automaticTop(now),
    prisma.siteSetting.findUnique({ where: { key: PROMOTION_KEY }, select: { value: true } })
  ]);
  const ranked = automatic.filter(id => candidates.has(id));
  // Products newer than the cached ranking still appear, after the ranked ones.
  const rest = [...candidates].filter(id => !ranked.includes(id));
  return combineTop(placements as Placement[], [...ranked, ...rest], parsePromotion(setting?.value).maxSlots, now).filter(item => candidates.has(item.id));
}
