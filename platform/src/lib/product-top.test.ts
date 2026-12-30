import assert from "node:assert/strict";
import test from "node:test";
import { combineTop, isRepeatedPurchase, paidSlotFree, placementLive, promotionRefund, rankAutomatic, topScore, type Placement } from "./product-top";

const now = new Date("2026-12-01T12:00:00Z");
const days = (n: number) => new Date(now.getTime() + n * 24 * 60 * 60 * 1000);

test("the score: sales weigh most, then stock, newness and views", () => {
  const base = { id: "a", sales30: 0, views: 0, inStock: false, createdAt: days(-200) };
  assert.equal(topScore(base, now), 0);
  assert.equal(topScore({ ...base, sales30: 2 }, now), 6);
  assert.equal(topScore({ ...base, inStock: true }, now), 2);
  assert.equal(topScore({ ...base, views: 3 }, now), 2);
  assert.equal(topScore({ ...base, createdAt: now }, now), 2);
  assert.equal(topScore({ ...base, createdAt: days(-30) }, now), 1);
});

test("automatic ranking is stable", () => {
  const items = [
    { id: "old", sales30: 0, views: 0, inStock: true, createdAt: days(-300) },
    { id: "seller", sales30: 4, views: 10, inStock: true, createdAt: days(-300) },
    { id: "new", sales30: 0, views: 0, inStock: true, createdAt: days(-1) }
  ];
  assert.deepEqual(rankAutomatic(items, now), ["seller", "new", "old"]);
});

const place = (productId: string, kind: "PAID" | "PINNED", over: Partial<Placement> = {}): Placement => ({ productId, kind, rank: null, startsAt: days(-1), endsAt: days(5), status: "ACTIVE", ...over });

test("paid first (within the slots), then pinned by place, then automatic, never twice", () => {
  const order = combineTop([
    place("p2", "PAID", { startsAt: days(-1) }), place("p1", "PAID", { startsAt: days(-2) }), place("p3", "PAID", { startsAt: days(0) }),
    place("pin2", "PINNED", { rank: 2, endsAt: null }), place("pin1", "PINNED", { rank: 1 }), place("auto1", "PINNED", { rank: 3 })
  ], ["auto1", "auto2", "p1"], 2, now);
  assert.deepEqual(order, [
    { id: "p1", paid: true }, { id: "p2", paid: true },
    { id: "pin1", paid: false }, { id: "pin2", paid: false }, { id: "auto1", paid: false },
    { id: "auto2", paid: false }, { id: "p3", paid: false }
  ].filter(item => item.id !== "p3"));
});

test("ended, cancelled or future placements do not count", () => {
  assert.equal(placementLive(place("a", "PAID", { endsAt: days(-0.1) }), now), false);
  assert.equal(placementLive(place("a", "PAID", { status: "CANCELLED" }), now), false);
  assert.equal(placementLive(place("a", "PINNED", { startsAt: days(1) }), now), false);
  assert.equal(placementLive(place("a", "PINNED", { endsAt: null }), now), true);
});

test("slots: a running ad may extend, a new one needs a free place", () => {
  assert.equal(paidSlotFree(["a", "b"], "a", 2), true);
  assert.equal(paidSlotFree(["a", "b"], "c", 2), false);
  assert.equal(paidSlotFree(["a"], "c", 2), true);
});

test("a cancelled ad returns the unused share, in whole so'm, never more than paid", () => {
  const start = days(-3), end = days(7);
  assert.equal(promotionRefund(1_000_000, start, end, now), 700_000);
  assert.equal(promotionRefund(1_000_000, start, end, days(8)), 0);
  assert.equal(promotionRefund(1_000_000, days(1), days(11), now), 1_000_000);
  assert.equal(promotionRefund(100_050, start, end, now) % 100, 0);
  assert.equal(promotionRefund(0, start, end, now), 0);
});

test("a clash on the purchase key counts as the same purchase, other errors do not", () => {
  assert.equal(isRepeatedPurchase({ code: "P2002", meta: { target: ["requestKey"] } }), true);
  assert.equal(isRepeatedPurchase({ code: "P2002", meta: { target: "ProductPromotion_requestKey_key" } }), true);
  assert.equal(isRepeatedPurchase({ code: "P2002", meta: { target: ["slug"] } }), false);
  assert.equal(isRepeatedPurchase({ code: "P2025" }), false);
  assert.equal(isRepeatedPurchase(null), false);
});

test("recommended order: top placements first, then a seeded shuffle that favours popular products", async () => {
  const { mixedOrder, seededUnit } = await import("./product-top");
  const now = new Date("2026-12-30T12:00:00Z");
  const live = (productId: string, kind: "PAID" | "PINNED", rank: number | null = null) => ({ productId, kind, rank, startsAt: new Date("2026-12-01"), endsAt: null, status: "ACTIVE" });
  const candidates = Array.from({ length: 200 }, (_, index) => `p${index}`);
  const order = mixedOrder([live("p50", "PINNED", 1), live("p70", "PAID"), live("gone", "PAID")], ["p0", "p1", "p2"], candidates, 3, now, "seed1");

  assert.deepEqual(order.slice(0, 2).map(item => item.id), ["p70", "p50"], "paid, then pinned, only products in this list");
  assert.equal(order[0].paid, true);
  assert.equal(order.length, candidates.length, "every product once");
  assert.equal(new Set(order.map(item => item.id)).size, candidates.length);
  assert.deepEqual(mixedOrder([], [], candidates, 3, now, "seed1"), mixedOrder([], [], candidates, 3, now, "seed1"), "same seed, same order");
  assert.notDeepEqual(mixedOrder([], [], candidates, 3, now, "seed1").map(item => item.id), mixedOrder([], [], candidates, 3, now, "seed2").map(item => item.id), "another visit, another order");
  assert.notDeepEqual(mixedOrder([], [], candidates, 3, now, "seed1").map(item => item.id), candidates, "not the plain list order");

  // Over many visits the most popular product comes early far more often than an unranked one.
  let popularEarly = 0, plainEarly = 0;
  for (let visit = 0; visit < 300; visit++) {
    const ids = mixedOrder([], ["p0"], candidates, 3, now, `v${visit}`).map(item => item.id);
    if (ids.indexOf("p0") < 50) popularEarly++;
    if (ids.indexOf("p199") < 50) plainEarly++;
  }
  assert.ok(popularEarly > plainEarly * 1.5, `popular ${popularEarly} vs plain ${plainEarly}`);
  const unit = seededUnit("a", "b");
  assert.ok(unit > 0 && unit < 1);
});
