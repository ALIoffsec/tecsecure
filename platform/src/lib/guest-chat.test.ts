import assert from "node:assert/strict";
import test from "node:test";
import { claimable, clearGuestCookie, guestCookie, guestKeyFrom, guestOwns, hashGuestKey, isGuestKey, newGuestKey, sameSiteWrite } from "./guest-chat";

test("guest keys are 32 random bytes, stored only as a hash", () => {
  const key = newGuestKey();
  assert.ok(isGuestKey(key));
  assert.notEqual(newGuestKey(), key);
  assert.equal(hashGuestKey(key).length, 64);
  assert.notEqual(hashGuestKey(key), key);
  assert.equal(isGuestKey("short"), false);
  assert.equal(isGuestKey(`${key}!`), false);
});

test("the cookie is HttpOnly, Secure, Lax, site-wide, 90 days; clearing expires it", () => {
  const cookie = guestCookie("k".repeat(43));
  for (const part of ["tec_chat=", "HttpOnly", "Secure", "SameSite=Lax", "Path=/", `Max-Age=${90 * 86400}`]) assert.ok(cookie.includes(part), part);
  assert.ok(clearGuestCookie().includes("Max-Age=0"));
});

test("the key is read only from the tec_chat cookie and only in the right shape", () => {
  const key = newGuestKey();
  assert.equal(guestKeyFrom(`a=1; tec_chat=${key}; b=2`), key);
  assert.equal(guestKeyFrom("tec_chat=bad"), null);
  assert.equal(guestKeyFrom(null), null);
});

test("ownership: id and hash must both match, and the conversation must have no account", () => {
  const mine = hashGuestKey(newGuestKey());
  const other = hashGuestKey(newGuestKey());
  const conversation = { id: "c1", customerId: null, guestKeyHash: mine };
  assert.equal(guestOwns(conversation, "c1", mine), true);
  assert.equal(guestOwns(conversation, "c2", mine), false, "foreign id");
  assert.equal(guestOwns(conversation, "c1", other), false, "foreign hash");
  assert.equal(guestOwns(conversation, "c1", null), false, "no cookie");
  assert.equal(guestOwns({ ...conversation, customerId: "u1" }, "c1", mine), false, "already claimed");
  assert.equal(guestOwns(null, "c1", mine), false);
});

test("claim: only an ownerless conversation with the cookie's hash moves to the account", () => {
  const mine = hashGuestKey(newGuestKey());
  assert.equal(claimable({ id: "c1", customerId: null, guestKeyHash: mine }, mine), true);
  assert.equal(claimable({ id: "c1", customerId: "u2", guestKeyHash: mine }, mine), false);
  assert.equal(claimable({ id: "c1", customerId: null, guestKeyHash: mine }, hashGuestKey(newGuestKey())), false);
  assert.equal(claimable(null, mine), false);
});

test("writes come only from this site", () => {
  const origin = "https://tecsecure.uz";
  assert.equal(sameSiteWrite(new Headers({ origin, "sec-fetch-site": "same-origin" }), origin), true);
  assert.equal(sameSiteWrite(new Headers({ origin: "https://evil.example", "sec-fetch-site": "cross-site" }), origin), false);
  assert.equal(sameSiteWrite(new Headers({ origin: "https://evil.example" }), origin), false);
  assert.equal(sameSiteWrite(new Headers({ "sec-fetch-site": "same-site" }), origin), false);
  assert.equal(sameSiteWrite(new Headers({}), origin), false);
});
