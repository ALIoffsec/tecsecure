import assert from "node:assert/strict";
import test from "node:test";
import { chosenTheme, preferenceBootstrapScript, preferenceCookieValue } from "./theme-preference";

/** Runs the real <head> script against a fake page and returns the theme and language it set. */
function boot(cookieBody: unknown, stored: string | null = null, consent = "all", osDark = false) {
  const root = { dataset: {} as Record<string, string>, style: {} as Record<string, string>, lang: "" };
  const cookies = [`tecsecure-cookie-consent=${consent}`];
  if (cookieBody !== undefined) cookies.push(`tecsecure-preferences=${encodeURIComponent(JSON.stringify(cookieBody))}`);
  const document = { documentElement: root, cookie: cookies.join("; ") };
  const localStorage = { getItem: (key: string) => key === "tecsecure-theme" ? stored : null };
  const window = { matchMedia: () => ({ matches: osDark }) };
  new Function("document", "localStorage", "window", preferenceBootstrapScript)(document, localStorage, window);
  return { theme: root.dataset.theme, lang: root.lang };
}

test("an old cookie's dark theme (written by the old code as a default) is ignored; its language stays", () => {
  const old = { locale: "ru", theme: "dark" };
  assert.equal(chosenTheme(old, null), null);
  assert.deepEqual(boot(old), { theme: "light", lang: "ru" });
});

test("a theme the visitor picked stays: version-2 cookie or this device's own choice", () => {
  const picked = preferenceCookieValue("uz", "dark", true);
  assert.equal(chosenTheme(picked, null), "dark");
  assert.deepEqual(boot(picked), { theme: "dark", lang: "uz" });
  assert.equal(chosenTheme(null, "dark"), "dark");
  assert.deepEqual(boot(undefined, "dark", "essential"), { theme: "dark", lang: "uz" });
  // "System" follows the OS only when the visitor picked it.
  assert.deepEqual(boot(preferenceCookieValue("en", "system", true), null, "all", true), { theme: "dark", lang: "en" });
});

test("no cookie, or a cookie without a chosen theme, opens light", () => {
  assert.deepEqual(boot(undefined), { theme: "light", lang: "uz" });
  assert.deepEqual(boot(preferenceCookieValue("ru", "dark", false)), { theme: "light", lang: "ru" });
  assert.deepEqual(preferenceCookieValue("ru", "dark", false), { v: 2, locale: "ru" });
  assert.equal(chosenTheme({ v: 2, theme: "dark" }, null), null);
  // An OS in dark mode does not matter for a visitor who never picked.
  assert.deepEqual(boot(undefined, null, "all", true), { theme: "light", lang: "uz" });
});
