import assert from "node:assert/strict";
import test from "node:test";
import { oauthSignIn, staffAllowedPath, staffNextPath } from "./staff-area";
import { landingFor } from "./safe-next";

test("a staff session opens only the admin panel; site pages send it to /admin", () => {
  for (const path of ["/", "/portal", "/portal/settings", "/learning", "/products", "/products/compare", "/cart", "/login", "/staff/login", "/admins", "/tg/shop"]) assert.equal(staffAllowedPath(path), false, path);
  for (const path of ["/admin", "/admin/crm", "/api/auth/logout", "/api/media/abc", "/tg/staff", "/_next/static/x.js", "/icon.svg", "/manifest.webmanifest"]) assert.equal(staffAllowedPath(path), true, path);
});

test("after sign-in a staff member lands in /admin; next counts only for admin pages and the staff app", () => {
  assert.equal(landingFor("STAFF", "/portal"), "/admin");
  assert.equal(landingFor("ADMIN", "/admin/crm?q=1"), "/admin/crm?q=1");
  assert.equal(landingFor("FOUNDER", "/tg/staff"), "/tg/staff");
  assert.equal(landingFor("CUSTOMER", "/admin/crm"), "/portal");
  assert.equal(landingFor("CUSTOMER", "/products"), "/products");
});

test("next is never an open redirect", () => {
  for (const bad of ["//evil.example/admin", "https://evil.example/admin", "/admin/../portal", "/\evil", "/admin%2f..%2fx", "admin", "/admin\u0000x", "/administrator"]) {
    assert.equal(staffNextPath(bad) === null || staffNextPath(bad)?.startsWith("/admin/") === true || staffNextPath(bad) === "/admin", true, bad);
  }
  assert.equal(staffNextPath("//evil.example/admin"), null);
  assert.equal(staffNextPath("https://evil.example/admin"), null);
  assert.equal(staffNextPath("/admin/../portal"), null);
  assert.equal(staffNextPath("/administrator"), null);
  assert.equal(staffNextPath("/admin/orders?status=NEW"), "/admin/orders?status=NEW");
});

test("OAuth: a staff account is entered only through a login linked before; never created or taken over", () => {
  assert.equal(oauthSignIn({ role: "STAFF" }, null), "signIn");
  assert.equal(oauthSignIn(null, { role: "STAFF" }), "refuse");
  assert.equal(oauthSignIn(null, { role: "ADMIN" }), "refuse");
  assert.equal(oauthSignIn(null, null), "create");
});

test("the proxy matcher names the same cookie as the staff hint", async () => {
  const { readFileSync } = await import("node:fs");
  const source = readFileSync(new URL("../proxy.ts", import.meta.url), "utf8");
  const { STAFF_HINT_COOKIE } = await import("./staff-area");
  assert.ok(source.includes(`key: "${STAFF_HINT_COOKIE}"`));
});

test("the staff matcher, compiled the way Next compiles it, catches every site page and skips files, API, admin and the staff app", async () => {
  const { config } = await import("../proxy");
  // Next's own compiler for matchers (not in its public types).
  type Compiled = { regexp: string; has?: { type: string }[] };
  const { getMiddlewareMatchers } = (await import("next/dist/build/analysis/get-page-static-info.js")) as unknown as { getMiddlewareMatchers: (matcher: unknown, nextConfig: object) => Compiled[] };
  const staff = getMiddlewareMatchers(config.matcher, {}).find(m => m.has?.some(h => h.type === "cookie"));
  assert.ok(staff, "staff matcher");
  const re = new RegExp(staff.regexp);
  for (const path of ["/", "/learning", "/cart", "/products/abc", "/portal/settings", "/login", "/admins", "/tg/shop"]) assert.equal(re.test(path), true, path);
  for (const path of ["/icon.svg", "/manifest.webmanifest", "/_next/static/chunks/x.js", "/api/auth/logout", "/api/auth/leave-staff", "/admin", "/admin/crm", "/tg/staff", "/tg/staff/orders"]) assert.equal(re.test(path), false, path);
});

test("staff may open only the site pages the admin panel links to, view only", () => {
  for (const path of ["/portal/orders/abc123/invoice", "/portal/invoices/inv1", "/products/hikvision-ds-2cd1023g0", "/s/my-shop"]) assert.equal(staffAllowedPath(path), true, path);
  for (const path of ["/portal/orders", "/portal/orders/abc123", "/portal/orders/abc123/invoice/x", "/portal/invoices", "/products", "/products/compare", "/products/a/b", "/s", "/s/shop/products", "/portal/settings/profile"]) assert.equal(staffAllowedPath(path), false, path);
});

test("the theme picker's preview opens the home page for staff, and nothing else", async () => {
  assert.equal(staffAllowedPath("/", { dest: "document", themePreview: true }), true);
  for (const path of ["/learning", "/products", "/portal", "/cart"]) assert.equal(staffAllowedPath(path, { themePreview: true }), false, path);
  const { proxy } = await import("../proxy");
  const { NextRequest } = await import("next/server");
  const visit = (path: string) => proxy(new NextRequest(`https://site.test${path}`, { headers: { cookie: "tecsecure_staff=1" } })).headers.get("location");
  assert.equal(visit("/?theme=clay_04341f_f8f3ea_fd6816"), null);
  assert.equal(visit("/"), "https://site.test/admin");
  assert.equal(visit("/products?theme=classic"), "https://site.test/admin");
});

test("the home page opens for staff only as the admin panel's same-origin preview frame", () => {
  assert.equal(staffAllowedPath("/", { dest: "iframe", site: "same-origin" }), true);
  assert.equal(staffAllowedPath("/", { dest: "document", site: "same-origin" }), false);
  assert.equal(staffAllowedPath("/", { dest: "iframe", site: "cross-site" }), false);
  assert.equal(staffAllowedPath("/", { dest: "iframe", site: null }), false);
  assert.equal(staffAllowedPath("/learning", { dest: "iframe", site: "same-origin" }), false);
});
