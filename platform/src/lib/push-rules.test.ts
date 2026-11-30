import assert from "node:assert/strict";
import test from "node:test";
import { CUSTOMER_EVENTS } from "./notifications";
import { PUSH_GROUPS, parsePushEvents, pushAllowed, pushGroupOf, readSubscription } from "./push-rules";

test("every customer event belongs to a settings group", () => {
  for (const event of CUSTOMER_EVENTS) assert.ok(PUSH_GROUPS.includes(pushGroupOf[event]), event);
});

test("no setting means everything; a setting lets through only its groups", () => {
  assert.equal(pushAllowed(null, "ORDER_STATUS_CHANGED"), true);
  assert.equal(pushAllowed(["orders"], "ORDER_STATUS_CHANGED"), true);
  assert.equal(pushAllowed(["orders"], "WALLET_APPROVED"), false);
  assert.equal(pushAllowed([], "SUPPORT_MESSAGE_RECEIVED"), false);
  assert.deepEqual(parsePushEvents(["wallet", "ghost", "orders"]), ["orders", "wallet"]);
  assert.equal(parsePushEvents("orders"), null);
});

test("only a real push subscription is accepted", () => {
  const good = { endpoint: "https://fcm.googleapis.com/fcm/send/abc123def456", keys: { p256dh: "B".repeat(87), auth: "a".repeat(22) } };
  assert.deepEqual(readSubscription(good), { endpoint: good.endpoint, p256dh: good.keys.p256dh, auth: good.keys.auth });
  assert.equal(readSubscription({ ...good, endpoint: "http://example.com/push/123456" }), null);
  assert.equal(readSubscription({ ...good, keys: { p256dh: "x", auth: "y" } }), null);
  assert.equal(readSubscription(null), null);
});
