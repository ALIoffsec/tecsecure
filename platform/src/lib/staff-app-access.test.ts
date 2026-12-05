import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { canMarkRefunded, staffAppTabs } from "./staff-app-access";
import { crmAccess } from "./crm";

test("a staff member without modules gets no work tabs and no Today tiles beyond the inbox", () => {
  const none = { role: "STAFF", permissions: [] as string[] };
  assert.deepEqual(staffAppTabs(none), ["crm", "inbox"]);
  const access = crmAccess(none);
  assert.equal(access.REQUESTS || access.PAYMENTS || access.PRODUCTS || access.WALLET || access.PROJECTS, false);
  assert.deepEqual(staffAppTabs({ role: "STAFF", permissions: ["REQUESTS", "PRODUCTS"] }), ["crm", "inbox", "requests", "orders"]);
  assert.deepEqual(staffAppTabs({ role: "CUSTOMER", permissions: ["REQUESTS"] }), []);
});

test("without PAYMENTS nobody sees or can press \"Money refunded\"; the API refuses too", () => {
  assert.equal(canMarkRefunded({ role: "STAFF", permissions: ["PRODUCTS"] }), false);
  assert.equal(canMarkRefunded({ role: "STAFF", permissions: ["PRODUCTS", "PAYMENTS"] }), true);
  assert.equal(canMarkRefunded({ role: "ADMIN", permissions: [] }), true);
  // The orders API's "refunded" branch asks for the PAYMENTS module before anything else.
  const api = readFileSync(new URL("../app/api/orders/[id]/route.ts", import.meta.url), "utf8");
  const branch = api.slice(api.indexOf("const refunded ="), api.indexOf("const receipt ="));
  assert.match(branch, /requireModuleApi\("PAYMENTS"\)/);
  // The orders page shows the button by the same rule.
  const page = readFileSync(new URL("../app/admin/orders/page.tsx", import.meta.url), "utf8");
  assert.match(page, /canMarkRefunded\(actor\)/);
});
