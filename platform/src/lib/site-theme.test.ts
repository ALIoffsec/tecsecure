import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { THEME_CODE, contrast, parseSiteTheme, siteThemeValue, themeBootstrapScript, themeCode, themePalettes, themeStyles, weakPairs } from "./site-theme";

const css = readFileSync(new URL("../app/site-theme.css", import.meta.url), "utf8");

/** Runs the real <head> script on a fake page. */
function boot(saved: string, path = "/", query = "", session: Record<string, string> = {}) {
  const style = { colorScheme: "", setProperty(name: string, value: string) { values[name] = value; }, removeProperty(name: string) { delete values[name]; } };
  const values: Record<string, string> = {};
  const root = { dataset: { theme: "light" } as Record<string, string>, style };
  const sessionStorage = { getItem: (key: string) => session[key] ?? null, setItem: (key: string, value: string) => { session[key] = value; }, removeItem: (key: string) => { delete session[key]; } };
  const window = {} as { tsTheme?: (saved?: string) => { code: string; preview: boolean } };
  new Function("document", "sessionStorage", "window", "location", themeBootstrapScript(saved))({ documentElement: root }, sessionStorage, window, { pathname: path, search: query });
  return { skin: root.dataset.skin, theme: root.dataset.theme, values, root, again: window.tsTheme!(), apply: window.tsTheme! };
}
const clay = themeCode({ style: "clay", colors: themePalettes[0].colors });

test("saved themes: only a known style with three colours is accepted", () => {
  assert.equal(themeStyles.length, 14);
  const theme = parseSiteTheme("clay_04341f_f8f3ea_fd6816");
  assert.deepEqual(theme, { style: "clay", colors: ["#04341f", "#f8f3ea", "#fd6816"] });
  assert.equal(siteThemeValue(theme!), "clay_04341f_f8f3ea_fd6816");
  for (const bad of [null, "", "clay", "disco_04341f_f8f3ea_fd6816", "clay_04341f_f8f3ea", "clay_04341f_f8f3ea_red;}<"]) assert.equal(parseSiteTheme(bad), null);
});

test("text stays readable on every ready colour set, and on any three colours", () => {
  const sets = [...themePalettes.map(item => item.colors), ["#808080", "#7a7a7a", "#858585"], ["#ffffff", "#ffffff", "#ffffff"]] as [string, string, string][];
  for (const colors of sets) {
    const part = themeCode({ style: "flat", colors }).split("_");
    for (const at of [0, 1, 2]) assert.ok(contrast(`#${part[at + 1]}`, `#${part[at + 4]}`) >= 4.3, `${colors} ${at}`);
  }
  for (const { colors } of themePalettes) assert.deepEqual(weakPairs({ style: "flat", colors }), { cards: false, buttons: false });
  assert.ok(weakPairs({ style: "flat", colors: ["#111111", "#222222", "#111111"] }).cards);
});

test("the head script applies the saved theme, and leaves the site alone without one", () => {
  assert.match(clay, THEME_CODE);
  const page = boot(clay);
  assert.equal(page.skin, "clay");
  assert.equal(page.theme, "dark");
  assert.equal(page.values["--l60"], "#04341f");
  assert.deepEqual(page.again, { code: clay, preview: false });
  assert.equal(boot("").skin, undefined);
  assert.equal(boot("").theme, "light");
});

test("the theme covers the whole system; only printed pages keep the original look", () => {
  for (const path of ["/", "/products", "/services", "/portal/orders", "/admin", "/admin/orders", "/tg/shop", "/tg/staff", "/shop"]) assert.equal(boot(clay, path).skin, "clay", path);
  for (const path of ["/portal/orders/1/invoice", "/shops/a/card"]) assert.equal(boot(clay, path).skin, undefined, path);
});

test("a theme saved in the admin takes over at once, and can be taken off again", () => {
  const page = boot("", "/admin");
  assert.equal(page.apply(clay).code, clay);
  assert.equal(page.root.dataset.skin, "clay");
  assert.equal(page.apply("").code, "");
  assert.equal(page.root.dataset.skin, undefined);
});

test("a preview lasts in its tab until it is ended, and never accepts anything but a theme code", () => {
  const session: Record<string, string> = {};
  const mono = themeCode({ style: "mono", colors: themePalettes[1].colors });
  assert.equal(boot(clay, "/", `?theme=${mono}`, session).skin, "mono");
  assert.equal(boot(clay, "/products", "", session).again.preview, true);
  assert.equal(boot(clay, "/", "?theme=classic", session).skin, undefined);
  assert.equal(boot(clay, "/", "?theme=off", session).skin, "clay");
  assert.equal(boot(clay, "/", "?theme=mono_x;color:red", {}).skin, "clay");
});

test("every style has its values, and the stylesheet names no colour outside the three", () => {
  for (const style of themeStyles) assert.ok(css.includes(`[data-skin="${style}"] {`), style);
  const rules = css.replace(/\/\*[\s\S]*?\*\//g, "").replace(/\.theme-preview-bar[^{]*\{[^}]*\}/g, "");
  assert.deepEqual([...new Set(rules.match(/#[0-9a-f]{3,8}\b/gi))].filter(color => !["#000", "#fff"].includes(color) && !color.startsWith("#app")), []);
});
