import assert from "node:assert/strict";
import test from "node:test";
import { staffAppPath, staffStartParam } from "./staff-app-links";

test("every bot button lands on its admin page; the parameter fits Telegram's rules", () => {
  const id = "cmabc123def456ghi789";
  const cases = [
    [{ kind: "inbox", id }, `/admin/inbox/${id}`], [{ kind: "inbox" }, "/admin/inbox"], [{ kind: "customer", id }, `/admin/crm/customers/${id}`],
    [{ kind: "requests" }, "/admin/crm/requests"], [{ kind: "request", id: "clx0000000000abcd" }, "/admin/crm/requests/clx0000000000abcd"], [{ kind: "orders" }, "/admin/orders"], [{ kind: "payments" }, "/admin?section=payments"],
    [{ kind: "wallet" }, "/admin?section=wallet"], [{ kind: "quotes" }, "/admin?section=projects"], [{ kind: "exams" }, "/admin/role-exams"],
    [{ kind: "shops" }, "/admin/shops"], [{ kind: "monitoring" }, "/admin/monitoring"], [{ kind: "today" }, "/admin/crm"]
  ] as const;
  for (const [target, path] of cases) {
    const param = staffStartParam(target);
    assert.match(param, /^[A-Za-z0-9_-]{1,64}$/);
    assert.equal(staffAppPath(param), path);
  }
});

test("an unknown or hostile parameter opens Today, never another address", () => {
  for (const bad of [undefined, "", "//evil.example", "https://evil.example", "c_../../x", "u_<script>", "c_short", 42]) {
    assert.equal(staffAppPath(bad), "/admin/crm");
  }
});

test("notifications open the right list; a private chat gets a web_app button, a group a startapp link", async () => {
  const { miniAppButton, startParamForReference } = await import("./staff-app-links");
  assert.equal(startParamForReference("ORD-2026-AB12"), "or");
  assert.equal(startParamForReference("MSG-2026-AB12"), "inbox");
  assert.equal(startParamForReference("TS-2026-AB12"), "rq");
  assert.equal(startParamForReference("X-1"), "today");
  assert.deepEqual(miniAppButton("or", "12345", "https://tecsecure.uz", "TecStaffBot"), { text: "📱 Mini App’da ochish", web_app: { url: "https://tecsecure.uz/tg/staff?open=or" } });
  assert.deepEqual(miniAppButton("or", "-100123", "https://tecsecure.uz", "@TecStaffBot"), { text: "📱 Mini App’da ochish", url: "https://t.me/TecStaffBot?startapp=or" });
  assert.equal(miniAppButton("or", "-100123", "https://tecsecure.uz", ""), null);
  // A bad parameter never reaches the button.
  assert.equal(miniAppButton("../x", "12345", "https://tecsecure.uz", "")?.web_app?.url, "https://tecsecure.uz/tg/staff?open=today");
});
