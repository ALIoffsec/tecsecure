import assert from "node:assert/strict";
import test from "node:test";
import { serviceCategories, serviceDetailsHref, serviceText, shortDescription } from "./service-catalog";

test("names and descriptions follow the language, falling back to Uzbek", () => {
  const service = { name: "Videokuzatuv", description: "IP kameralar.", translations: { ru: { name: "Видеонаблюдение" }, en: { name: "", description: "IP cameras." } } };
  assert.deepEqual(serviceText(service, "uz"), { name: "Videokuzatuv", description: "IP kameralar." });
  assert.deepEqual(serviceText(service, "ru"), { name: "Видеонаблюдение", description: "IP kameralar." });
  assert.deepEqual(serviceText(service, "en"), { name: "Videokuzatuv", description: "IP cameras." });
  assert.deepEqual(serviceText({ ...service, translations: null }, "ru").name, "Videokuzatuv");
});

test("Details keeps the SEO pages and falls back to /services/[slug]", () => {
  const ru = { "/xizmat/toshkentda-videokuzatuv-ornatish": "/ru/uslugi/ustanovka-videonablyudeniya-tashkent" };
  assert.equal(serviceDetailsHref({ slug: "videokuzatuv", seoPath: "/xizmat/toshkentda-videokuzatuv-ornatish" }, ru, "uz"), "/xizmat/toshkentda-videokuzatuv-ornatish");
  assert.equal(serviceDetailsHref({ slug: "videokuzatuv", seoPath: "/xizmat/toshkentda-videokuzatuv-ornatish" }, ru, "ru"), "/ru/uslugi/ustanovka-videonablyudeniya-tashkent");
  assert.equal(serviceDetailsHref({ slug: "audit", seoPath: null }), "/services/audit");
  assert.equal(serviceDetailsHref({ slug: "x", seoPath: "https://evil.example" }), "/services/x");
  assert.equal(serviceDetailsHref({ slug: "x", seoPath: "//evil.example" }), "/services/x");
});

test("cards get the first sentence; categories keep their first order", () => {
  assert.equal(shortDescription("Birinchi gap. Ikkinchi gap."), "Birinchi gap.");
  assert.ok(shortDescription("a".repeat(300)).length <= 140);
  assert.deepEqual(serviceCategories([{ category: { slug: "b", name: "B" } }, { category: null }, { category: { slug: "a", name: "A" } }, { category: { slug: "b", name: "B" } }]).map((c) => c.slug), ["b", "a"]);
});

test("the home page hides only the main services staff switched off", async () => {
  const { homeServices } = await import("./service-catalog");
  const hrefs = { cctv: "/xizmat/a", network: "/xizmat/b" };
  const rows = [{ id: "call", seoPath: null }, { id: "cctv", seoPath: "/xizmat/a" }, { id: "network", seoPath: "/xizmat/b" }, { id: "new", seoPath: "/xizmat/c" }];
  assert.deepEqual(homeServices(rows, hrefs, ["cctv", "network"]).map((row) => row.id), ["call", "cctv", "network", "new"]);
  assert.deepEqual(homeServices(rows, hrefs, ["network"]).map((row) => row.id), ["call", "network", "new"]);
});
