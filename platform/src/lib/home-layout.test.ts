import assert from "node:assert/strict";
import test from "node:test";
import { blockText, defaultHomeLayout, homeBlockIds, parseHomeLayout, pickInOrder } from "./home-layout";

test("nothing stored, or something broken, gives the code's layout", () => {
  assert.deepEqual(parseHomeLayout(null), defaultHomeLayout);
  assert.deepEqual(parseHomeLayout("{not json"), defaultHomeLayout);
  assert.deepEqual(parseHomeLayout(JSON.stringify({ blocks: "nope" })), defaultHomeLayout);
});

test("every block appears exactly once, in the stored order, unknown ones dropped", () => {
  const layout = parseHomeLayout(JSON.stringify({ blocks: [{ id: "shop", enabled: false }, { id: "hero", enabled: true }, { id: "shop", enabled: true }, { id: "ghost", enabled: true }] }));
  // The stored blocks keep their order; missing ones are placed by the code's order (see the merge test).
  assert.deepEqual(layout.blocks.filter(block => block.id === "shop" || block.id === "hero"), [{ id: "shop", enabled: false }, { id: "hero", enabled: true }]);
  assert.equal(layout.blocks.length, homeBlockIds.length);
  assert.deepEqual(new Set(layout.blocks.map(block => block.id)), new Set(homeBlockIds));
});

test("texts are trimmed, empty ones fall back to the default", () => {
  const layout = parseHomeLayout(JSON.stringify({ texts: { hero: { title: { uz: "  Salom  ", ru: "   " } }, ghost: { title: { uz: "x" } } } }));
  assert.equal(blockText(layout, "hero", "title", "uz", "default"), "Salom");
  assert.equal(blockText(layout, "hero", "title", "ru", "по умолчанию"), "по умолчанию");
  assert.equal("ghost" in layout.texts, false);
});

test("services keep only known ids without repeats; none chosen means all", () => {
  assert.deepEqual(parseHomeLayout(JSON.stringify({ services: ["audit", "cctv", "audit", "nope"] })).services, ["audit", "cctv"]);
  assert.deepEqual(parseHomeLayout(JSON.stringify({ services: [] })).services, defaultHomeLayout.services);
});

test("chosen items keep their order and skip ones that no longer exist", () => {
  const available = [{ slug: "a" }, { slug: "b" }, { slug: "c" }];
  assert.deepEqual(pickInOrder(["c", "x", "a"], available, available, 8).map(item => item.slug), ["c", "a"]);
  assert.deepEqual(pickInOrder([], available, available.slice(0, 2), 8).map(item => item.slug), ["a", "b"]);
  assert.deepEqual(pickInOrder(["a", "b", "c"], available, available, 2).map(item => item.slug), ["a", "b"]);
});

test("a layout saved in the market period loads cleanly: banner and sections are dropped, the a1c849e blocks come back in their places", () => {
  const saved = JSON.stringify({
    blocks: [{ id: "banner", enabled: true }, { id: "sections", enabled: false }, { id: "services", enabled: true }, { id: "learning", enabled: true }, { id: "shop", enabled: true }, { id: "work", enabled: true }, { id: "brands", enabled: true }],
    banner: { mediaId: "abc", href: "/learning", title: { uz: "Banner" } },
    footerEffect: false
  });
  const layout = parseHomeLayout(saved);
  assert.deepEqual(layout.blocks.map(block => block.id), ["hero", "services", "learning", "shop", "how", "work", "brands", "trust", "contact"]);
  assert.equal(layout.blocks.every(block => block.enabled), true);
  assert.equal("banner" in layout, false);
  // The footer effect switch (kept from the market work) survives.
  assert.equal(layout.footerEffect, false);
});

test("a block missing from a saved layout comes back on in its default place; one staff switched off stays off", () => {
  const before = parseHomeLayout(JSON.stringify({ blocks: [{ id: "services", enabled: true }, { id: "shop", enabled: false }] }));
  assert.deepEqual(before.blocks.slice(0, 2), [{ id: "hero", enabled: true }, { id: "services", enabled: true }]);
  assert.equal(before.blocks.find(block => block.id === "shop")?.enabled, false);
  assert.equal(defaultHomeLayout.footerEffect, true);
});

