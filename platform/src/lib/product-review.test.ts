import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { markChecked, missingLanguages, needsCheck, parseReviewMap, reviewChips } from "./product-review";

const complete = { media: ["m1"], priceMinor: 1000, specifications: { a: "1" }, categoryId: "c1", translations: { ru: { name: "Камера" }, en: { name: "Camera" } } };

test("stored map keeps only well-formed entries", () => {
  const map = parseReviewMap(JSON.stringify({
    good: { source: "supplier", conflicts: ["Weight", "Weight", 5, ""] },
    badSource: { source: "guess" },
    "bad id!": { source: "official" },
    list: [1, 2]
  }));
  assert.deepEqual(map, { good: { source: "supplier", conflicts: ["Weight"] } });
  assert.deepEqual(parseReviewMap("not json"), {});
  assert.deepEqual(parseReviewMap(null), {});
});

test("a complete, maker-checked product shows only the green mark", () => {
  assert.deepEqual(reviewChips(complete, { source: "official" }).map((chip) => chip.key), ["verified"]);
});

test("problems are listed most urgent first with their colour", () => {
  const chips = reviewChips({ media: [], priceMinor: null, specifications: null, categoryId: null, translations: { ru: { name: "Камера" } } },
    { source: "supplier", conflicts: ["Weight", "Dimensions"], discontinued: true });
  assert.deepEqual(chips.map((chip) => [chip.key, chip.tone]), [
    ["noPhoto", "danger"], ["noPrice", "danger"], ["conflict", "conflict"], ["noSpecs", "warning"], ["noCategory", "warning"],
    ["noTranslation", "info"], ["discontinued", "muted"], ["supplierOnly", "supplier"]
  ]);
  assert.equal(chips.find((chip) => chip.key === "conflict")?.detail, "Weight, Dimensions");
  assert.equal(chips.find((chip) => chip.key === "noTranslation")?.detail, "EN");
});

test("missing languages counts an empty name as missing", () => {
  assert.deepEqual(missingLanguages(null), ["RU", "EN"]);
  assert.deepEqual(missingLanguages({ ru: { name: "  " }, en: { name: "Camera" } }), ["RU"]);
});

test("marking as checked clears open questions but keeps the discontinued note", () => {
  const map = markChecked({ a: { source: "supplier", conflicts: ["Weight"], discontinued: true } }, "a");
  assert.deepEqual(map.a, { source: "staff", discontinued: true });
  assert.equal(needsCheck(map.a), false);
  assert.equal(needsCheck({ source: "supplier" }), true);
  assert.equal(needsCheck({ source: "official", conflicts: ["Weight"] }), true);
  assert.deepEqual(reviewChips(complete, map.a).map((chip) => chip.key), ["discontinued", "staffChecked"]);
});

test("review marks stay in the admin: no public page or API reads them", () => {
  const publicFiles = ["src/app/products/page.tsx", "src/app/products/[slug]/page.tsx", "src/app/api/products/list/route.ts", "src/components/product-card.tsx"];
  for (const file of publicFiles) assert.doesNotMatch(readFileSync(file, "utf8"), /product-review|productReviewFlags/, file);
});
