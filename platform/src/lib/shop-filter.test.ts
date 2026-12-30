import assert from "node:assert/strict";
import test from "node:test";
import { splitCategories } from "./shop-filter";

const cats = Array.from({ length: 12 }, (_, i) => ({ slug: `c${i + 1}` }));

test("eight categories show and the rest fold away", () => {
  const { shown, more } = splitCategories(cats);
  assert.deepEqual(shown.map(c => c.slug), ["c1", "c2", "c3", "c4", "c5", "c6", "c7", "c8"]);
  assert.equal(more.length, 4);
});

test("a short list folds nothing", () => {
  assert.deepEqual(splitCategories(cats.slice(0, 8)).more, []);
  assert.equal(splitCategories([]).shown.length, 0);
});

test("the selected category is never hidden", () => {
  const { shown, more } = splitCategories(cats, "c11");
  assert.ok(shown.some(c => c.slug === "c11"));
  assert.ok(!more.some(c => c.slug === "c11"));
  assert.equal(shown.length + more.length, 12);
});

test("a selected category already visible changes nothing", () => {
  const { shown, more } = splitCategories(cats, "c2");
  assert.equal(shown.length, 8);
  assert.equal(more.length, 4);
});
