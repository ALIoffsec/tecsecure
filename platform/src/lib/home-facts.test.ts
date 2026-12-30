import assert from "node:assert/strict";
import test from "node:test";
import { emptyHomeFacts, homeFactsSchema, isNumericFigure, parseHomeFacts, priceFrom, splitTrustFigures, tidyFigure } from "./home-facts";

test("missing or broken stored figures count as empty, so nothing invented reaches the page", () => {
  assert.deepEqual(parseHomeFacts(null), emptyHomeFacts);
  assert.deepEqual(parseHomeFacts("{not json"), emptyHomeFacts);
  assert.deepEqual(parseHomeFacts(JSON.stringify({ trust: { projects: "x".repeat(41) } })), emptyHomeFacts);
  assert.equal(Object.values(emptyHomeFacts.trust).every(value => value === ""), true);
});

test("partly filled figures keep what was entered and leave the rest empty", () => {
  const facts = parseHomeFacts(JSON.stringify({ trust: { projects: " 40+ " }, services: { cctv: { from: "1 000 000 so‘m" } } }));
  assert.equal(facts.trust.projects, "40+");
  assert.equal(facts.trust.years, "");
  assert.equal(facts.services.cctv.from, "1 000 000 so‘m");
  assert.equal(facts.services.audit.duration, "");
});

test("the admin form cannot store unknown keys or long values", () => {
  const services = { cctv: { from: "", duration: "", warranty: "" }, network: { from: "", duration: "", warranty: "" }, audit: { from: "", duration: "", warranty: "" }, support: { from: "", duration: "", warranty: "" } };
  assert.equal(homeFactsSchema.safeParse({ trust: { projects: "", years: "", clients: "", warranty: "", rating: "5" }, services }).success, false);
  assert.equal(homeFactsSchema.safeParse({ trust: { projects: "y".repeat(41), years: "", clients: "", warranty: "" }, services }).success, false);
  assert.equal(homeFactsSchema.safeParse({ trust: { projects: "", years: "", clients: "", warranty: "" }, services }).success, true);
});

test("a starting price reads with its currency in each language; monthly services say so; nothing is invented", () => {
  const nb = (text: string) => text.replace(/[  ]/g, " ");
  assert.equal(nb(priceFrom("250 000", "uz")), "250 000 so‘mdan");
  assert.equal(nb(priceFrom("250 000", "ru")), "от 250 000 сум");
  assert.equal(nb(priceFrom("250 000", "en")), "from 250 000 UZS");
  assert.equal(nb(priceFrom("1 500 000 minimal", "uz", true)), "1 500 000 so‘mdan / oy");
  assert.equal(nb(priceFrom("1 500 000 minimal", "ru", true)), "от 1 500 000 сум / мес");
  assert.equal(nb(priceFrom("1 000 000 so‘m", "en")), "from 1 000 000 UZS");
  assert.equal(nb(priceFrom("$150", "en")), "from 150 USD");
  assert.equal(priceFrom("kelishiladi", "uz"), "kelishiladi");
  assert.equal(priceFrom("  ", "uz"), "");
});


test("trust figures: numbers keep their plus, words go on a line of their own", () => {
  const { numbers, lines } = splitTrustFigures([["642 +", "bajarilgan loyiha"], ["4+", "yil tajriba"], ["90", "mijoz"], ["ishlab chiqaruvchi kafolati", "kafolat"]]);
  assert.deepEqual(numbers, [["642+", "bajarilgan loyiha"], ["4+", "yil tajriba"], ["90", "mijoz"]]);
  assert.deepEqual(lines, [["Kafolat", "ishlab chiqaruvchi kafolati"]]);
});

test("trust figures: empty ones vanish and one or four values still split cleanly", () => {
  assert.deepEqual(splitTrustFigures([["", "mijoz"], ["  ", "kafolat"]]), { numbers: [], lines: [] });
  assert.deepEqual(splitTrustFigures([["1 200", "mijoz"]]).numbers, [["1 200", "mijoz"]]);
  assert.equal(splitTrustFigures([["1", "a"], ["2", "b"], ["3", "c"], ["4+", "d"]]).numbers.length, 4);
  assert.equal(isNumericFigure("12 oy"), false);
  assert.equal(tidyFigure(" 642   + "), "642+");
});
