import assert from "node:assert/strict";
import test from "node:test";
import { searchPages } from "./search-pages";

test("pages that left the menu's Help group are still found by search", () => {
  for (const locale of ["uz", "ru", "en"] as const) {
    const hrefs = searchPages(locale).map(page => page.href);
    for (const href of ["/services#faq", "/estimate", "/terms"]) assert.ok(hrefs.includes(href), `${locale}: ${href}`);
    assert.equal(new Set(hrefs).size, hrefs.length, `${locale}: no duplicates`);
  }
});
