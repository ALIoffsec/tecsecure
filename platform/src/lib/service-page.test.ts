import assert from "node:assert/strict";
import test from "node:test";
import { orderedCategories, searchServices, serviceFaq, serviceIncludes, serviceProblems, serviceTools, CHIP_ORDER } from "./service-page";
import { serviceCategoryLabels } from "./service-catalog";

const service = (name: string, description: string, translations: unknown = null) => ({ name, description, translations });

test("chips keep the page's order; unknown categories come last", () => {
  const sorted = orderedCategories([{ slug: "boshqa", name: "B" }, { slug: "audit", name: "A" }, { slug: "xavfsizlik", name: "V" }, { slug: "tarmoq", name: "T" }]);
  assert.deepEqual(sorted.map((item) => item.slug), ["xavfsizlik", "tarmoq", "audit", "boshqa"]);
  for (const slug of CHIP_ORDER) assert.ok(serviceCategoryLabels[slug], `${slug} has a label in three languages`);
});

test("search finds a service by any language and ignores apostrophe spelling", () => {
  const list = [
    service("Ofis tarmog‘i va Wi-Fi", "Uzilmaydigan internet.", { ru: { name: "Сеть и Wi-Fi для офиса", description: "Интернет" } }),
    service("IP-telefoniya", "IP-telefoniya tizimlarini o‘rnatish.")
  ];
  assert.equal(searchServices(list, "").length, 2);
  assert.deepEqual(searchServices(list, "tarmog'i").map((item) => item.name), ["Ofis tarmog‘i va Wi-Fi"]);
  assert.deepEqual(searchServices(list, "сеть wi-fi").map((item) => item.name), ["Ofis tarmog‘i va Wi-Fi"]);
  assert.deepEqual(searchServices(list, "telefon").map((item) => item.name), ["IP-telefoniya"]);
  assert.equal(searchServices(list, "printer").length, 0);
});

test("details: the first sentence leads, the ';' parts after it are what is included", () => {
  assert.deepEqual(serviceIncludes("Uzilmaydigan internet. Tarmoqni tekshirish; kabel va kommutator; mehmon tarmog‘ini ajratish."), {
    lead: "Uzilmaydigan internet.", items: ["Tarmoqni tekshirish", "Kabel va kommutator", "Mehmon tarmog‘ini ajratish"]
  });
  assert.deepEqual(serviceIncludes("IP-telefoniya tizimlarini o‘rnatish."), { lead: "IP-telefoniya tizimlarini o‘rnatish.", items: [] });
  assert.deepEqual(serviceIncludes("Birinchi gap. Ikkinchi gap."), { lead: "Birinchi gap. Ikkinchi gap.", items: [] });
});

test("problems, questions and tools exist in three languages and keep the old anchors", () => {
  for (const id of ["wifi", "office", "cctv", "access", "support", "advice"]) assert.ok(serviceProblems.some((problem) => problem.id === id), id);
  for (const problem of serviceProblems) for (const locale of ["uz", "ru", "en"] as const) assert.ok(problem.text[locale]);
  assert.equal(serviceFaq.uz.length, serviceFaq.ru.length);
  assert.equal(serviceFaq.uz.length, serviceFaq.en.length);
  for (const tool of serviceTools) assert.match(tool.href, /^\/[a-z-]+$/);
});

test("a problem tapped again never raises the count; the call is offered only when it is not in the cart", async () => {
  const { solveOutcome } = await import("./service-page");
  assert.deepEqual(solveOutcome(false, false, false), { add: true, already: false, offerCall: true });
  assert.deepEqual(solveOutcome(true, false, false), { add: false, already: true, offerCall: true }, "already in the cart");
  assert.equal(solveOutcome(false, true, false).offerCall, false, "the call is already in the cart");
  assert.equal(solveOutcome(false, false, true).offerCall, false, "the tapped service is the call itself");
});
