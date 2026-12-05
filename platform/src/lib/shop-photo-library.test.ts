import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { photoAllowed, rankLibrary } from "./shop-photo-library";

const photo = (over: Partial<{ id: string; ownerId: string | null; private: boolean; mimeType: string }> = {}) => ({ id: "m1", ownerId: "other", private: false, mimeType: "image/jpeg", ...over });

test("a seller may pick their own public photo or a photo of the site's published catalogue", () => {
  assert.equal(photoAllowed(photo({ ownerId: "seller" }), "seller", false), true);
  assert.equal(photoAllowed(photo(), "seller", true), true);
});

test("a private file or another shop's photo not on any published product cannot be picked", () => {
  // A receipt or document (private), even one in the library by mistake.
  assert.equal(photoAllowed(photo({ private: true }), "seller", true), false);
  assert.equal(photoAllowed(photo({ private: true, ownerId: "seller" }), "seller", false), false);
  // Another shop's photo still under review is not in the library.
  assert.equal(photoAllowed(photo({ ownerId: "other-shop" }), "seller", false), false);
  // Not an image, or not found at all.
  assert.equal(photoAllowed(photo({ mimeType: "application/pdf" }), "seller", true), false);
  assert.equal(photoAllowed(undefined, "seller", true), false);
});

test("photos matching the product name come first", () => {
  const items = [{ productName: "Router TP-Link" }, { productName: "Hikvision kamera 4MP" }, { productName: "Kabel UTP" }];
  assert.equal(rankLibrary(items, "IP kamera Hikvision")[0].productName, "Hikvision kamera 4MP");
  assert.deepEqual(rankLibrary(items, ""), items);
});

test("a photo used by another product is never deleted: cleanup only touches private receipts", () => {
  const cleanup = readFileSync(new URL("./media-maintenance.ts", import.meta.url), "utf8");
  assert.match(cleanup, /mediaAsset\.deleteMany\(\{ where: \{ id: \{ in: orphans \}, private: true \} \}\)/);
  // The seller product API checks every photo with photosAllowed, never by ownership alone.
  for (const file of ["../app/api/shop/products/route.ts", "../app/api/shop/products/[id]/route.ts"]) {
    const source = readFileSync(new URL(file, import.meta.url), "utf8");
    assert.match(source, /photosAllowed\(seller\.user\.id, parsed\.data\.media\)/, file);
  }
});
