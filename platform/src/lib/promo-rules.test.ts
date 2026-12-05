import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { defaultPromoSettings, parsePromoSettings, promoDiscountMinor, promoDiscountTec, redeemFirstPurchase, validatePromoSettings, type PromoPort, type PromoScope } from "./promo-rules";
import { refundRoom } from "./order-flow";

const so = (amount: number) => amount * 100;

test("20% of the total, at most 200 000 so'm, in whole so'm", () => {
  assert.equal(promoDiscountMinor(so(500_000), defaultPromoSettings), so(100_000));
  assert.equal(promoDiscountMinor(so(1_000_000), defaultPromoSettings), so(200_000));
  assert.equal(promoDiscountMinor(so(5_000_000), defaultPromoSettings), so(200_000));
  assert.equal(promoDiscountMinor(so(100_000) + 77, defaultPromoSettings), so(20_000));
  assert.equal(promoDiscountMinor(so(12_345), defaultPromoSettings) % 100, 0);
  assert.equal(promoDiscountMinor(0, defaultPromoSettings), 0);
});

test("learning in TEC: 20% off, worth at most 200 000 so'm at the TEC price", () => {
  const tec = 4_990 * 100;
  assert.equal(promoDiscountTec(100, tec, defaultPromoSettings), 20);
  assert.equal(promoDiscountTec(1000, tec, defaultPromoSettings), 40);
  assert.ok(promoDiscountTec(1000, tec, defaultPromoSettings) * tec <= so(200_000));
});

test("settings fall back to the defaults and reject bad values", () => {
  assert.deepEqual(parsePromoSettings(null), defaultPromoSettings);
  assert.deepEqual(parsePromoSettings("not json"), defaultPromoSettings);
  assert.equal(parsePromoSettings(JSON.stringify({ code: "yangi 20", enabled: false })).code, "YANGI20");
  assert.equal(parsePromoSettings(JSON.stringify({ enabled: false })).enabled, false);
  assert.equal(validatePromoSettings({ code: "x", percent: 20, maxMinor: so(1) }).ok, false);
  assert.equal(validatePromoSettings({ code: "BAHOR", percent: 95, maxMinor: so(1) }).ok, false);
  assert.equal(validatePromoSettings({ code: "BAHOR", percent: 15, maxMinor: so(100_000), enabled: true, scopes: { PRODUCT: true } }).ok, true);
});

/** An in-memory store with the same locking contract as the database port: one redeem per person at a time. */
function memoryStore() {
  const purchases = new Map<string, number>();
  const phones = new Map<string, string>();
  const redemptions: { userId: string; phone: string; orderRef: string; releasedAt: Date | null }[] = [];
  const locks = new Map<string, Promise<void>>();
  return {
    purchases, phones, redemptions,
    /** Runs one "transaction": locks are held until it ends, like pg_advisory_xact_lock. */
    async transaction<T>(work: (port: PromoPort) => Promise<T>): Promise<T> {
      const held: (() => void)[] = [];
      const take = async (key: string) => {
        while (locks.has(key)) await locks.get(key);
        let release!: () => void;
        locks.set(key, new Promise<void>((resolve) => { release = () => { locks.delete(key); resolve(); }; }));
        held.push(release);
      };
      const tick = () => new Promise((resolve) => setTimeout(resolve, 1));
      const port: PromoPort = {
        async lock(userId, phone) { await take(`u:${userId}`); await take(`p:${phone}`); },
        async accountsWithPhone(userId, phone) { await tick(); return [userId, ...[...phones].filter(([, p]) => p === phone).map(([id]) => id)]; },
        async countPurchases(ids) { await tick(); return ids.reduce((sum, id) => sum + (purchases.get(id) ?? 0), 0); },
        async hasActiveRedemption(ids, phone) { await tick(); return redemptions.some((r) => !r.releasedAt && (ids.includes(r.userId) || r.phone === phone)); },
        async createRedemption(row) { await tick(); redemptions.push({ ...row, releasedAt: null }); }
      };
      try {
        const result = await work(port);
        return result;
      } finally {
        held.reverse().forEach((release) => release());
      }
    }
  };
}

const input = (userId: string, orderRef: string, scope: PromoScope = "PRODUCT") => ({
  settings: defaultPromoSettings, scope, code: "yangi20", userId, verifiedPhone: "+998 90 123 45 67" as string | null, orderRef, amountMinor: so(20_000)
});

test("the first purchase gets the discount; a second purchase does not", async () => {
  const store = memoryStore();
  store.phones.set("a", "998901234567");
  assert.deepEqual(await store.transaction((port) => redeemFirstPurchase(port, input("a", "ORD-1"))), { ok: true });
  store.purchases.set("a", 1);
  assert.deepEqual(await store.transaction((port) => redeemFirstPurchase(port, input("a", "ORD-2"))), { ok: false, reason: "USED" });
  // Even without a promo row, an earlier purchase means it is not the first one.
  const other = memoryStore();
  other.purchases.set("b", 1);
  assert.deepEqual(await other.transaction((port) => redeemFirstPurchase(port, input("b", "ORD-3"))), { ok: false, reason: "NOT_FIRST" });
});

test("a second account with the same verified phone gets nothing", async () => {
  const store = memoryStore();
  store.phones.set("a", "998901234567");
  store.phones.set("b", "998901234567");
  assert.equal((await store.transaction((port) => redeemFirstPurchase(port, input("a", "ORD-1")))).ok, true);
  assert.deepEqual(await store.transaction((port) => redeemFirstPurchase(port, input("b", "ORD-2"))), { ok: false, reason: "USED" });
  // A purchase on the other account (without the code) also counts for the phone.
  const second = memoryStore();
  second.phones.set("a", "998901234567");
  second.phones.set("b", "998901234567");
  second.purchases.set("a", 1);
  assert.deepEqual(await second.transaction((port) => redeemFirstPurchase(port, input("b", "ORD-3"))), { ok: false, reason: "NOT_FIRST" });
});

test("two orders at the same moment: only one gets the discount", async () => {
  const store = memoryStore();
  const results = await Promise.all([
    store.transaction((port) => redeemFirstPurchase(port, input("a", "ORD-1"))),
    store.transaction((port) => redeemFirstPurchase(port, input("a", "ORD-2"))),
    store.transaction((port) => redeemFirstPurchase(port, input("a", "ORD-3", "SERVICE")))
  ]);
  assert.equal(results.filter((result) => result.ok).length, 1);
  assert.equal(store.redemptions.length, 1);
});

test("a cancelled unpaid order gives the code back", async () => {
  const store = memoryStore();
  assert.equal((await store.transaction((port) => redeemFirstPurchase(port, input("a", "ORD-1")))).ok, true);
  store.redemptions[0].releasedAt = new Date();
  assert.equal((await store.transaction((port) => redeemFirstPurchase(port, input("a", "ORD-2")))).ok, true);
});

test("wrong code, scope off, no verified phone or nothing priced: no discount", async () => {
  const store = memoryStore();
  const run = (over: Partial<ReturnType<typeof input>>) => store.transaction((port) => redeemFirstPurchase(port, { ...input("a", "ORD-1"), ...over }));
  assert.deepEqual(await run({ code: "OTHER" }), { ok: false, reason: "CODE" });
  assert.deepEqual(await run({ settings: { ...defaultPromoSettings, enabled: false } }), { ok: false, reason: "OFF" });
  assert.deepEqual(await run({ settings: { ...defaultPromoSettings, scopes: { PRODUCT: false, SERVICE: true, LEARNING: true } } }), { ok: false, reason: "SCOPE" });
  assert.deepEqual(await run({ verifiedPhone: null }), { ok: false, reason: "PHONE" });
  assert.deepEqual(await run({ amountMinor: 0 }), { ok: false, reason: "NOTHING_TO_DISCOUNT" });
  assert.equal(store.redemptions.length, 0);
});

test("refunds never exceed what was paid after the discount", () => {
  const paid = so(800_000); // 1 000 000 so'm order with a 200 000 so'm discount
  assert.equal(refundRoom(paid, 0, so(1_000_000)), paid);
  assert.equal(refundRoom(paid, so(300_000), so(1_000_000)), so(500_000));
});

test("every purchase route redeems inside its transaction and cancel gives the code back", () => {
  const read = (path: string) => readFileSync(new URL(path, import.meta.url), "utf8");
  for (const path of ["../app/api/orders/route.ts", "../app/api/service-orders/route.ts", "../app/api/learning/purchases/route.ts"]) {
    const source = read(path);
    assert.match(source, /redeemPromo\(tx,/, path);
  }
  assert.match(read("./order-flow.ts"), /releasePromo\(tx, order\.reference\)/);
  assert.match(read("../app/api/admin/service-orders/[id]/route.ts"), /releasePromo\(tx,/);
  assert.match(read("./promo.ts"), /pg_advisory_xact_lock/);
});
