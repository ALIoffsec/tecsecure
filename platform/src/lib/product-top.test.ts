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
