import assert from "node:assert/strict";
import test from "node:test";
import { oauthSignIn, staffAllowedPath, staffNextPath } from "./staff-area";
import { landingFor } from "./safe-next";

test("a staff session opens only the admin panel; site pages send it to /admin", () => {
  for (const path of ["/", "/portal", "/portal/settings", "/learning", "/products/x", "/login", "/staff/login", "/admins", "/tg/shop"]) assert.equal(staffAllowedPath(path), false, path);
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
