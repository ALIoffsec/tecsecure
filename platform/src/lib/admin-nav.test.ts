import assert from "node:assert/strict";
import test from "node:test";
import { activeNavItem, adminNav, adminSectionKeys, canSeeNavItem, visibleNav } from "./admin-nav";

test("every item has its own URL and a name in all three languages, none joined with another language", () => {
  assert.equal(new Set(adminNav.map(item => item.href)).size, adminNav.length);
  assert.equal(new Set(adminNav.map(item => item.key)).size, adminNav.length);
  for (const item of adminNav) {
    assert.ok(item.href === "/admin" || item.href.startsWith("/admin/") || item.href.startsWith("/admin?section="), item.href);
    for (const word of Object.values(item.label)) { assert.ok(word.length > 1 && word.length <= 20, word); assert.ok(!word.includes(" · "), word); }
  }
});

test("staff see only what their modules cover; admins see everything; customers nothing", () => {
  const keys = (actor: { role: string; permissions: string[] }) => visibleNav(actor).flatMap(group => group.items.map(item => item.key));
  const news = keys({ role: "STAFF", permissions: ["NEWS"] });
  assert.deepEqual(news, ["overview", "account", "crm", "inbox", "news"]);
  const admin = keys({ role: "ADMIN", permissions: [] });
  assert.equal(admin.length, adminNav.length);
  assert.deepEqual(keys({ role: "CUSTOMER", permissions: ["NEWS"] }), []);
  const shops = adminNav.find(item => item.key === "shops")!;
  assert.equal(canSeeNavItem({ role: "STAFF", permissions: ["PRODUCTS", "USERS"] }, shops), false);
  const staffUsers = adminNav.find(item => item.key === "users")!;
  assert.equal(canSeeNavItem({ role: "STAFF", permissions: ["USERS"] }, staffUsers), false);
  // Exam reports and certificates follow the CONTENT module, the same rule as their pages and APIs.
  const content = keys({ role: "STAFF", permissions: ["CONTENT"] });
  assert.ok(content.includes("certifications") && content.includes("role-exams") && content.includes("learning"));
});

test("the marked item follows the route, the section and the parent of a detail page", () => {
  assert.equal(activeNavItem("/admin", null)?.item.key, "overview");
  assert.equal(activeNavItem("/admin", "payments")?.item.key, "payments");
  assert.equal(activeNavItem("/admin", "nonsense")?.item.key, "overview");
  assert.deepEqual(activeNavItem("/admin/orders", null)?.exact, true);
  assert.equal(activeNavItem("/admin/inbox/abc", null)?.item.key, "inbox");
  assert.equal(activeNavItem("/admin/inbox/abc", null)?.exact, false);
  assert.equal(activeNavItem("/admin/crm/customers/x", null)?.item.key, "crm");
  assert.equal(activeNavItem("/admin/products/x/edit", null)?.item.key, "products");
  assert.equal(activeNavItem("/admin/app", null), null);
  assert.equal(activeNavItem("/admin/crm/requests", null)?.exact, true);
  assert.equal(activeNavItem("/admin/crm/requests/x", null)?.item.key, "requests");
  assert.equal(activeNavItem("/admin/crm/team", null)?.item.key, "crm");
  assert.ok(adminSectionKeys.includes("payments") && !adminSectionKeys.includes("orders") && !adminSectionKeys.includes("requests"));
});
