import assert from "node:assert/strict";
import test from "node:test";
import { bannerFor, blockText, defaultHomeLayout, homeBlockIds, parseHomeLayout, pickInOrder, safeBannerHref } from "./home-layout";

test("nothing stored, or something broken, gives the code's layout", () => {
  assert.deepEqual(parseHomeLayout(null), defaultHomeLayout);
  assert.deepEqual(parseHomeLayout("{not json"), defaultHomeLayout);
  assert.deepEqual(parseHomeLayout(JSON.stringify({ blocks: "nope" })), defaultHomeLayout);
});

test("every block appears exactly once, in the stored order, unknown ones dropped", () => {
  const layout = parseHomeLayout(JSON.stringify({ blocks: [{ id: "shop", enabled: false }, { id: "services", enabled: true }, { id: "shop", enabled: true }, { id: "ghost", enabled: true }, { id: "hero", enabled: true }] }));
  assert.deepEqual(layout.blocks.filter(block => block.id === "shop" || block.id === "services"), [{ id: "shop", enabled: false }, { id: "services", enabled: true }]);
  assert.equal(layout.blocks.length, homeBlockIds.length);
  assert.deepEqual(new Set(layout.blocks.map(block => block.id)), new Set(homeBlockIds));
});

test("the market layout: banner and sections first; work and brands start off; an older saved layout gets the new blocks on top", () => {
  assert.deepEqual(defaultHomeLayout.blocks.map(block => block.id), ["banner", "sections", "services", "shop", "learning", "work", "brands"]);
  assert.deepEqual(defaultHomeLayout.blocks.filter(block => !block.enabled).map(block => block.id), ["work", "brands"]);
  const old = parseHomeLayout(JSON.stringify({ blocks: [{ id: "hero", enabled: true }, { id: "services", enabled: true }, { id: "learning", enabled: true }, { id: "shop", enabled: false }, { id: "how", enabled: true }, { id: "work", enabled: true }] }));
  assert.deepEqual(old.blocks.map(block => block.id), ["banner", "sections", "services", "learning", "shop", "work", "brands"]);
  assert.equal(old.blocks.find(block => block.id === "brands")?.enabled, false);
  assert.equal(old.blocks.find(block => block.id === "work")?.enabled, true);
});

test("the banner shows only when staff filled it in; its link stays safe; the footer effect is on unless switched off", () => {
  assert.equal(bannerFor(defaultHomeLayout, "uz"), null);
  const layout = parseHomeLayout(JSON.stringify({ banner: { mediaId: "abc123", href: "javascript:alert(1)", title: { uz: " Yangi kurslar " } } }));
  assert.deepEqual(bannerFor(layout, "ru"), { mediaId: "abc123", href: "", title: "Yangi kurslar" });
  assert.equal(safeBannerHref("/learning"), "/learning");
  assert.equal(safeBannerHref("//evil.example"), "");
  assert.equal(safeBannerHref("https://t.me/tecsecure"), "https://t.me/tecsecure");
  assert.equal(defaultHomeLayout.footerEffect, true);
  assert.equal(parseHomeLayout(JSON.stringify({ footerEffect: false })).footerEffect, false);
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

test("merge: a block missing from the saved layout comes back on, in its default place; a block staff switched off stays off", () => {
  // Saved before "sections" existed: it is added, switched on, right after the banner.
  const before = parseHomeLayout(JSON.stringify({ blocks: [{ id: "banner", enabled: true }, { id: "services", enabled: true }, { id: "learning", enabled: true }, { id: "shop", enabled: true }] }));
  assert.deepEqual(before.blocks.slice(0, 3), [{ id: "banner", enabled: true }, { id: "sections", enabled: true }, { id: "services", enabled: true }]);
  // Saved with "sections" switched off in admin: that choice is kept, not overruled by the default.
  const chosen = parseHomeLayout(JSON.stringify({ blocks: [{ id: "banner", enabled: true }, { id: "sections", enabled: false }, { id: "services", enabled: true }] }));
  assert.equal(chosen.blocks.find(block => block.id === "sections")?.enabled, false);
});

