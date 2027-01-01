import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { parseServiceOrderInput, priceServiceLines, serviceCartTotals, servicePaymentTransitionAllowed, servicePriceWarning, tashkentDay, visitDateAllowed, visitStart } from "./service-order-rules";

const now = new Date("2026-12-07T10:00:00Z");
const valid = {
  lines: [{ serviceId: "svc-specialist-call", quantity: 1 }],
  address: "Toshkent, Chilonzor 9-kvartal, 12-uy",
  latitude: 41.28,
  longitude: 69.2,
  visitDate: "2026-12-08",
  visitSlot: "09-12",
  phone: "+998 90 123 45 67",
  note: "",
  paymentMethod: "CASH",
  acceptTerms: true,
  idempotencyKey: "abcdefgh12345678"
};

test("a complete order parses and merges repeated lines", () => {
  const result = parseServiceOrderInput({ ...valid, lines: [{ serviceId: "a", quantity: 1 }, { serviceId: "a", quantity: 2 }] }, now);
  assert.ok(result.ok);
  if (result.ok) assert.deepEqual(result.value.lines, [{ serviceId: "a", quantity: 3 }]);
});

test("consent to the starting-price warning is required", () => {
  assert.equal(parseServiceOrderInput({ ...valid, acceptTerms: false }, now).ok, false);
  assert.equal(parseServiceOrderInput({ ...valid, acceptTerms: "true" }, now).ok, false);
});

test("bad lines, slots, methods and phones are refused", () => {
  assert.equal(parseServiceOrderInput({ ...valid, lines: [] }, now).ok, false);
  assert.equal(parseServiceOrderInput({ ...valid, lines: [{ serviceId: "a b", quantity: 1 }] }, now).ok, false);
  assert.equal(parseServiceOrderInput({ ...valid, lines: [{ serviceId: "a", quantity: 0 }] }, now).ok, false);
  assert.equal(parseServiceOrderInput({ ...valid, lines: [{ serviceId: "a", quantity: 1.5 }] }, now).ok, false);
  assert.equal(parseServiceOrderInput({ ...valid, visitSlot: "08-09" }, now).ok, false);
  assert.equal(parseServiceOrderInput({ ...valid, paymentMethod: "WALLET" }, now).ok, false);
  assert.equal(parseServiceOrderInput({ ...valid, phone: "12" }, now).ok, false);
  assert.equal(parseServiceOrderInput({ ...valid, address: "x" }, now).ok, false);
});

test("the visit day is today (Tashkent) up to 60 days ahead", () => {
  assert.equal(tashkentDay(new Date("2026-12-07T20:00:00Z")), "2026-12-08");
  assert.equal(visitDateAllowed("2026-12-07", now), true);
  assert.equal(visitDateAllowed("2026-12-06", now), false);
  assert.equal(visitDateAllowed("2027-02-05", now), true);
  assert.equal(visitDateAllowed("2027-02-06", now), false);
  assert.equal(visitDateAllowed("2026-02-30", now), false);
});

test("the visit starts when its window opens in Tashkent", () => {
  assert.equal(visitStart("2026-12-08", "09-12").toISOString(), "2026-12-08T04:00:00.000Z");
  assert.equal(visitStart("2026-12-08", "18-21").toISOString(), "2026-12-08T13:00:00.000Z");
});

test("prices come from the database, and a missing service fails the order", () => {
  const services = [
    { id: "call", name: "Mutaxassis chaqirish", startingPriceMinor: 10_000_000 },
    { id: "cctv", name: "Videokuzatuv", startingPriceMinor: null }
  ];
  const result = priceServiceLines([{ serviceId: "call", quantity: 2 }, { serviceId: "cctv", quantity: 1 }], services);
  assert.ok(result.ok);
  if (result.ok) {
    assert.equal(result.value.subtotalMinor, 20_000_000);
    assert.equal(result.value.hasUnpriced, true);
  }
  assert.equal(priceServiceLines([{ serviceId: "gone", quantity: 1 }], services).ok, false);
});

test("only an unpaid order can be marked paid or cancelled", () => {
  assert.equal(servicePaymentTransitionAllowed("UNPAID", "PAID"), true);
  assert.equal(servicePaymentTransitionAllowed("UNPAID", "CANCELLED"), true);
  assert.equal(servicePaymentTransitionAllowed("PAID", "UNPAID"), false);
  assert.equal(servicePaymentTransitionAllowed("CANCELLED", "PAID"), false);
});

test("the warning exists in three languages", () => {
  for (const text of Object.values(servicePriceWarning)) assert.ok(text.length > 40);
});

test("the order route takes prices from the database and needs a customer", () => {
  const route = readFileSync(new URL("../app/api/service-orders/route.ts", import.meta.url), "utf8");
  assert.match(route, /priceServiceLines\(/);
  assert.match(route, /status: "PUBLISHED", availability: true/);
  assert.match(route, /role !== "CUSTOMER"/);
  assert.match(route, /idempotencyKey/);
  assert.doesNotMatch(route, /body\.(subtotal|total)/);
});

test("a service without a price never counts as 0 so'm in the cart or the order", () => {
  const cart = serviceCartTotals([
    { priceMinor: 10_000_000, quantity: 1 },
    { priceMinor: 25_000_000, quantity: 2 },
    { priceMinor: null, quantity: 3 },
    { priceMinor: 0, quantity: 1 }
  ]);
  assert.equal(cart.totalMinor, 60_000_000);
  assert.equal(cart.unpriced, true);
  assert.equal(cart.count, 7);
  assert.deepEqual(serviceCartTotals([{ priceMinor: 10_000_000, quantity: 1 }]), { totalMinor: 10_000_000, count: 1, unpriced: false });
  const order = priceServiceLines([{ serviceId: "audit", quantity: 1 }, { serviceId: "zero", quantity: 1 }], [
    { id: "audit", name: "Audit", startingPriceMinor: null },
    { id: "zero", name: "Zero", startingPriceMinor: 0 }
  ]);
  assert.ok(order.ok);
  if (order.ok) {
    assert.equal(order.value.subtotalMinor, 0);
    assert.equal(order.value.hasUnpriced, true);
    assert.deepEqual(order.value.lines.map((line) => line.unitPriceMinor), [null, null]);
  }
});

test("the services order button moves only by the site's motion switch, never the OS setting", () => {
  const css = readFileSync(new URL("../app/services-cart.css", import.meta.url), "utf8");
  const motion = readFileSync(new URL("./button-motion.ts", import.meta.url), "utf8");
  assert.doesNotMatch(css, /prefers-reduced-motion/);
  assert.match(css, /html\[data-motion="off"\] #app-shell \.service-runner/);
  assert.match(motion, /export function startServiceOrderMotion/);
  assert.match(motion, /motion\.wait\(3850\)/);
});

test("the cart total says when a price is agreed instead of showing 0", async () => {
  const { serviceTotalText } = await import("./service-order-rules");
  const { formatMinor } = await import("./format");
  assert.equal(serviceTotalText(0, true, "uz"), "Narx kelishiladi");
  assert.equal(serviceTotalText(0, true, "ru"), "Цена договорная");
  assert.equal(serviceTotalText(0, true, "en"), "Price agreed");
  assert.equal(serviceTotalText(50_000_000, true, "uz"), `${formatMinor(50_000_000, "UZS", "uz")} + kelishiladigan narx`);
  assert.equal(serviceTotalText(50_000_000, true, "en"), `${formatMinor(50_000_000, "UZS", "en")} + agreed price`);
  assert.equal(serviceTotalText(50_000_000, false, "uz"), formatMinor(50_000_000, "UZS", "uz"));
  assert.equal(serviceTotalText(0, false, "uz"), formatMinor(0, "UZS", "uz"), "an empty priced total stays a number");
});
