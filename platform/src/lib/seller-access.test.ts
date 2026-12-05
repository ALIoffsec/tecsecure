import assert from "node:assert/strict";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import test from "node:test";
import { sellingBlock } from "./shop-products-server";
import { isRepeatedPurchase } from "./product-top";

const apiRoot = fileURLToPath(new URL("../app/api/shop", import.meta.url));
function routes(dir: string): string[] {
  return readdirSync(dir).flatMap(name => {
    const path = join(dir, name);
    return statSync(path).isDirectory() ? routes(path) : name === "route.ts" ? [path] : [];
  });
}

test("IDOR: every seller API finds the shop from the signed-in owner, never from the request", () => {
  const files = routes(apiRoot);
  assert.ok(files.length >= 10, "the seller API was found");
  for (const file of files) {
    const source = readFileSync(file, "utf8");
    assert.match(source, /requireSellingShop\(\)|currentShopOwner\(\)/, file);
    // No route takes a shop id from the body, the query or the path.
    assert.doesNotMatch(source, /shopId:\s*z\.|searchParams\.get\("shopId"\)|params:\s*Promise<\{[^}]*shopId/, file);
  }
  // One product or order is looked up inside the seller's own shop only.
  for (const file of files.filter(path => /\[(id|orderId)\]/.test(path))) {
    assert.match(readFileSync(file, "utf8"), /shopId: seller\.shop\.id|seller\.shop\.id/, file);
  }
});

test("an archived, suspended, waiting or rejected shop cannot sell; only an ACTIVE one can", () => {
  for (const status of ["ARCHIVED", "SUSPENDED", "PENDING", "REJECTED"]) assert.equal(sellingBlock(status), "SHOP_NOT_ACTIVE", status);
  assert.equal(sellingBlock(null), "NO_SHOP");
  assert.equal(sellingBlock("ACTIVE"), null);
});

test("buying the same promotion twice takes the money once", () => {
  const route = readFileSync(join(apiRoot, "products/[id]/promote/route.ts"), "utf8");
  // The purchase key is bound to the shop, checked before and again under the lock, and a key clash counts as the same purchase.
  assert.match(route, /requestKey = parsed\.data\.requestKey \? `\$\{seller\.shop\.id\}:/);
  assert.match(route, /if \(requestKey && await tx\.productPromotion\.findUnique\(\{ where: \{ requestKey \}/);
  assert.match(route, /isRepeatedPurchase\(error\)/);
  assert.equal(typeof isRepeatedPurchase, "function");
  // The app sends one key per purchase and makes a new one only after an answer.
  const app = readFileSync(fileURLToPath(new URL("../components/seller/seller-products.tsx", import.meta.url)), "utf8");
  assert.match(app, /requestKey: promoKey\.current/);
});
