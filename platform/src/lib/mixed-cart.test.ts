import assert from "node:assert/strict";
import { test } from "node:test";
import { placementOrder, promoPart, showCartButton, visitAddress, visitProblem } from "./mixed-cart";

const offer = { percent: 20, maxMinor: 20_000_000, scopes: { PRODUCT: true, SERVICE: true } };

test("the code goes where it saves more, and only where it is allowed", () => {
  assert.equal(promoPart(offer, 50_000_000, 10_000_000), "PRODUCT");
  assert.equal(promoPart(offer, 10_000_000, 50_000_000), "SERVICE");
  assert.equal(promoPart(offer, 200_000_000, 300_000_000), "PRODUCT", "both reach the cap");
  assert.equal(promoPart(offer, null, 10_000_000), "SERVICE", "products without a price get no discount");
  assert.equal(promoPart({ ...offer, scopes: { PRODUCT: false, SERVICE: true } }, 90_000_000, 0), "SERVICE");
  assert.equal(promoPart({ ...offer, scopes: { PRODUCT: true, SERVICE: false } }, 0, 90_000_000), "PRODUCT");
});

test("the part with the code is placed first; without one products go first", () => {
  assert.deepEqual(placementOrder(true, true, null), ["PRODUCT", "SERVICE"]);
  assert.deepEqual(placementOrder(true, true, "PRODUCT"), ["PRODUCT", "SERVICE"]);
  assert.deepEqual(placementOrder(true, true, "SERVICE"), ["SERVICE", "PRODUCT"]);
  assert.deepEqual(placementOrder(true, false, null), ["PRODUCT"]);
  assert.deepEqual(placementOrder(false, true, null), ["SERVICE"]);
});

test("a visit that the server would refuse is found before anything is sent", () => {
  const now = new Date("2026-12-31T06:00:00Z");
  const good = { address: "Toshkent, Navoiy 1", visitDate: "2027-01-02", phone: "+998 90 123 45 67" };
  assert.equal(visitProblem(good, now), null);
  assert.equal(visitProblem({ ...good, address: "  uy " }, now), "ADDRESS");
  assert.equal(visitProblem({ ...good, visitDate: "2026-12-30" }, now), "DATE");
  assert.equal(visitProblem({ ...good, visitDate: "" }, now), "DATE");
  assert.equal(visitProblem({ ...good, phone: "1234567" }, now), "PHONE");
  assert.equal(visitAddress("Toshkent shahri", " Toshkent ", ""), "Toshkent shahri, Toshkent");
});

test("the floating cart: home only when filled, shop and services always, never on the cart or the desks", () => {
  assert.equal(showCartButton("/", 0), false);
  assert.equal(showCartButton("/", 1), true);
  assert.equal(showCartButton("/products/abc", 0), true);
  assert.equal(showCartButton("/services", 0), true);
  assert.equal(showCartButton("/s/dokon", 2), true);
  for (const path of ["/cart", "/services/cart", "/admin/orders", "/staff", "/portal", "/login", "/learning/a"]) assert.equal(showCartButton(path, 3), false, path);
});
