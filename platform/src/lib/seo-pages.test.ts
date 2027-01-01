import test from "node:test";
import assert from "node:assert/strict";
import robots from "@/app/robots";
import { seoFooterLinks } from "./growth-copy";
import { seoGuides } from "./seo-guides";
import { SEO_RU_BASE, SEO_UZ_BASE, landingPathOf, seoPagesRu, seoPagesUz } from "./seo-pages";

test("every landing page has a twin that points back, a guide and its own title", () => {
  for (const [pages, others] of [[seoPagesUz, seoPagesRu], [seoPagesRu, seoPagesUz]]) {
    for (const page of pages) {
      const twin = others.find((item) => item.slug === page.twin);
      assert.equal(twin?.twin, page.slug, page.slug);
      assert.equal(twin?.serviceSlug, page.serviceSlug);
      assert.ok(seoGuides[page.slug]?.guide.length, page.slug);
      assert.ok(page.title.length <= 65, `${page.title} (${page.title.length})`);
      assert.ok(page.description.length <= 170, `${page.slug} description (${page.description.length})`);
    }
  }
  const all = [...seoPagesUz, ...seoPagesRu];
  assert.equal(new Set(all.map((page) => page.title)).size, all.length);
  assert.equal(Object.keys(seoGuides).length, all.length);
});

test("links between the landing pages and from the footer lead to pages that exist", () => {
  const known = new Set([...seoPagesUz.map((page) => `${SEO_UZ_BASE}/${page.slug}`), ...seoPagesRu.map((page) => `${SEO_RU_BASE}/${page.slug}`)]);
  const links = [...Object.values(seoGuides).flatMap((guide) => guide.links), ...seoFooterLinks.uz, ...seoFooterLinks.ru];
  for (const { href } of links) if (/^\/(xizmat|ru)\//.test(href)) assert.ok(known.has(href), href);
  assert.equal(seoFooterLinks.uz.length, seoPagesUz.length);
  assert.equal(seoFooterLinks.ru.length, seoPagesRu.length);
});

test("a service with a landing page points to it, another keeps its own address", () => {
  assert.equal(landingPathOf("videokuzatuv"), "/xizmat/toshkentda-videokuzatuv-ornatish");
  assert.equal(landingPathOf("ip-telefoniya"), null);
});

test("robots.txt keeps the product photos open and closes only the seller page itself", () => {
  const rules = robots().rules as { allow: string[]; disallow: string[] };
  assert.ok(rules.allow.includes("/api/media/"));
  assert.ok(rules.disallow.includes("/api/"));
  assert.ok(!rules.disallow.includes("/shop"));
});
