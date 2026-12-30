/**
 * "Top products": the three ways a product reaches the top and how they are combined. Pure, so the
 * formula, the order and the refund are tested without a database.
 *
 * 1. Automatic: a score from real data only (sales in the last 30 days, page views, stock, newness).
 * 2. Pinned: staff put a product at a fixed place, optionally until a date.
 * 3. Paid: a shop buys 7, 14 or 30 days; it is always marked as advertising.
 * Shown in that order of priority: paid (at most `slots` of them), pinned, automatic; never twice.
 */
export const PAID_DAY_CHOICES = [7, 14, 30] as const;
const DAY_MS = 24 * 60 * 60 * 1000;

export type TopInput = { id: string; sales30: number; views: number; inStock: boolean; createdAt: Date };

/**
 * The automatic score. Sales weigh most (3 points each); views count with diminishing returns
 * (log2(1 + views)); a product in stock gets 2 points; a new one up to 2 points, fading over 60 days.
 */
export function topScore(item: TopInput, now: Date): number {
  const ageDays = Math.max(0, (now.getTime() - item.createdAt.getTime()) / DAY_MS);
  const newness = Math.max(0, 2 - ageDays / 30);
  return 3 * Math.max(0, item.sales30) + Math.log2(1 + Math.max(0, item.views)) + (item.inStock ? 2 : 0) + newness;
}

/** Ids by automatic score, best first; ties go to the newer product, then the id, so the order is stable. */
export function rankAutomatic(items: TopInput[], now: Date): string[] {
  return items
    .map(item => ({ item, score: topScore(item, now) }))
    .sort((a, b) => b.score - a.score || b.item.createdAt.getTime() - a.item.createdAt.getTime() || a.item.id.localeCompare(b.item.id))
    .map(entry => entry.item.id);
}

export type Placement = { productId: string; kind: "PAID" | "PINNED"; rank: number | null; startsAt: Date; endsAt: Date | null; status: string };

/** Whether a placement counts right now. */
export function placementLive(placement: Placement, now: Date) {
  return placement.status === "ACTIVE" && placement.startsAt <= now && (placement.endsAt === null || placement.endsAt > now);
}

/**
 * The final order: live paid placements first (oldest first, at most `slots`), then live pinned ones by
 * their place number, then the automatic ranking. A product appears once, at its best position.
 */
export function combineTop(placements: Placement[], automatic: string[], slots: number, now: Date): { id: string; paid: boolean }[] {
  const live = placements.filter(item => placementLive(item, now));
  const paid = live.filter(item => item.kind === "PAID").sort((a, b) => a.startsAt.getTime() - b.startsAt.getTime());
  const pinned = live.filter(item => item.kind === "PINNED").sort((a, b) => (a.rank ?? 9999) - (b.rank ?? 9999) || a.startsAt.getTime() - b.startsAt.getTime());
  const out: { id: string; paid: boolean }[] = [];
  const seen = new Set<string>();
  const push = (id: string, isPaid: boolean) => { if (!seen.has(id)) { seen.add(id); out.push({ id, paid: isPaid }); } };
  let paidShown = 0;
  for (const item of paid) { if (paidShown >= slots) break; if (!seen.has(item.productId)) { push(item.productId, true); paidShown += 1; } }
  for (const item of pinned) push(item.productId, false);
  for (const id of automatic) push(id, false);
  return out;
}

/** Whether another paid placement fits: a product already advertised may extend; a new one needs a free slot. */
export function paidSlotFree(liveProducts: string[], productId: string, slots: number) {
  return liveProducts.includes(productId) || new Set(liveProducts).size < slots;
}

/**
 * What goes back to the shop when staff cancel a paid placement: the unused share of the price, in whole
 * so'm, never more than was paid and nothing for a placement already over.
 */
export function promotionRefund(paidMinor: number, startsAt: Date, endsAt: Date, now: Date): number {
  const total = endsAt.getTime() - startsAt.getTime();
  if (total <= 0 || paidMinor <= 0 || now >= endsAt) return 0;
  const left = Math.min(total, endsAt.getTime() - Math.max(now.getTime(), startsAt.getTime()));
  return Math.min(paidMinor, Math.floor((paidMinor * left) / total / 100) * 100);
}

/** A unique-key clash on the purchase key: the same purchase already went through (Prisma code P2002). */
export function isRepeatedPurchase(error: unknown): boolean {
  const known = error as { code?: unknown; meta?: { target?: unknown } } | null;
  if (!known || known.code !== "P2002") return false;
  const target = known.meta?.target;
  return Array.isArray(target) ? target.includes("requestKey") : typeof target === "string" && target.includes("requestKey");
}

/** A number in (0, 1) from a seed and a product id: the same pair always gives the same number. */
export function seededUnit(seed: string, id: string): number {
  let hash = 2166136261;
  for (const character of `${seed}:${id}`) { hash ^= character.charCodeAt(0); hash = Math.imul(hash, 16777619); }
  // A final mix so ids that differ only at the end still land far apart.
  hash ^= hash >>> 15; hash = Math.imul(hash, 2246822507); hash ^= hash >>> 13; hash = Math.imul(hash, 3266489909); hash ^= hash >>> 16;
  return ((hash >>> 0) + 0.5) / 4294967296;
}

/**
 * The shop's default "recommended" order: live top placements first (paid, then pinned, exactly as in
 * the Top order), then everything else in a random order that favours popular products. The order is
 * fixed by the seed, so the pages of one visit never repeat or skip a product.
 * `ranked` is the automatic popularity ranking (sales, views, stock); a product's place in it gives it
 * up to four times the chance of an unranked one to come early. Weighted shuffle: key = u^(1/weight).
 */
export function mixedOrder(placements: Placement[], ranked: string[], candidates: string[], slots: number, now: Date, seed: string): { id: string; paid: boolean }[] {
  const inSet = new Set(candidates);
  const head = combineTop(placements, [], slots, now).filter(item => inSet.has(item.id));
  const taken = new Set(head.map(item => item.id));
  const position = new Map(ranked.filter(id => inSet.has(id)).map((id, index, list) => [id, 1 - index / Math.max(1, list.length)]));
  const tail = candidates
    .filter(id => !taken.has(id))
    .map(id => ({ id, key: Math.pow(seededUnit(seed, id), 1 / (1 + 3 * (position.get(id) ?? 0))) }))
    .sort((a, b) => b.key - a.key || a.id.localeCompare(b.id))
    .map(entry => ({ id: entry.id, paid: false }));
  return [...head, ...tail];
}
