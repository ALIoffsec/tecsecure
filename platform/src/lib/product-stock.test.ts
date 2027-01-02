import assert from "node:assert/strict";
import test from "node:test";
import { isStockStatus, stockUpdateSchema } from "./product-stock";

test("a stock update takes many products and counts a repeated one once", () => {
  const parsed = stockUpdateSchema.parse({ ids: ["a1", "b2", "a1"], stockStatus: "OUT_OF_STOCK" });
  assert.deepEqual(parsed, { ids: ["a1", "b2"], stockStatus: "OUT_OF_STOCK" });
});

test("a stock update refuses an empty list, a bad id and an unknown state", () => {
  assert.equal(stockUpdateSchema.safeParse({ ids: [], stockStatus: "IN_STOCK" }).success, false);
  assert.equal(stockUpdateSchema.safeParse({ ids: ["a b"], stockStatus: "IN_STOCK" }).success, false);
  assert.equal(stockUpdateSchema.safeParse({ ids: ["a1"], stockStatus: "SOLD" }).success, false);
  assert.equal(stockUpdateSchema.safeParse({ ids: ["a1"] }).success, false);
});

test("only the four stock states work as a list filter", () => {
  assert.equal(isStockStatus("ON_REQUEST"), true);
  assert.equal(isStockStatus(""), false);
  assert.equal(isStockStatus(null), false);
});
