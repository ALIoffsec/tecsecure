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
  assert.deepEqual(layout.blocks.slice(0, 2), [{ id: "shop", enabled: false }, { id: "hero", enabled: true }]);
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
