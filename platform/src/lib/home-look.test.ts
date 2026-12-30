import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { homeLookColors, homeLooks, isHomeLook, resolveHomeLook } from "./home-look";

test("the original look is the default for missing, broken or unknown values", () => {
  for (const value of [undefined, null, "", "EMERALD", "../emerald", "liquid"]) assert.equal(resolveHomeLook(value), "classic");
  assert.equal(isHomeLook(["emerald"]), false);
});

test("the saved look is used, and a valid ?look= only previews another one", () => {
  assert.equal(resolveHomeLook("emerald"), "emerald");
  assert.equal(resolveHomeLook("emerald", "classic"), "classic");
  assert.equal(resolveHomeLook("classic", ["graphite", "emerald"]), "graphite");
  assert.equal(resolveHomeLook("graphite", "nope"), "graphite");
});

test("the stylesheet uses exactly the three colours of each look", () => {
  const css = readFileSync(new URL("../app/home-look.css", import.meta.url), "utf8").toLowerCase();
  const allowed = new Set(Object.values(homeLookColors).flat().map((color) => color.toLowerCase()));
  // #000 is only ever an alpha mask or a shadow; #home-look and the like are selectors, not colours.
  const used = [...css.matchAll(/#([0-9a-f]{6}|[0-9a-f]{3})(?![\w-])/g)].map((match) => match[0]).filter((color) => color !== "#000");
  for (const color of allowed) assert.ok(used.includes(color), `${color} is missing`);
  for (const color of used) assert.ok(allowed.has(color), `${color} is not in the palette`);
  assert.equal(homeLooks.length, Object.keys(homeLookColors).length + 1);
});
