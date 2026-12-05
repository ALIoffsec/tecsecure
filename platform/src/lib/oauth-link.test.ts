import assert from "node:assert/strict";
import test from "node:test";
import { linkIntent, oauthLinkOutcome, readLinkIntent } from "./oauth-link";

test("a link intent is bound to one account and provider, signed, and expires", () => {
  const value = linkIntent("user1", "google", "s3cret", 1_000);
  assert.deepEqual(readLinkIntent(value, "s3cret", 2_000), { userId: "user1", provider: "google" });
  assert.equal(readLinkIntent(value, "other", 2_000), null);
  assert.equal(readLinkIntent(value.replace("user1", "user2"), "s3cret", 2_000), null);
  assert.equal(readLinkIntent(value, "s3cret", 1_000 + 11 * 60 * 1000), null);
  assert.equal(readLinkIntent(linkIntent("u", "facebook", "s3cret", 1_000), "s3cret", 2_000), null);
  assert.equal(readLinkIntent(undefined, "s3cret"), null);
});

test("connecting a login that belongs to another account of the person offers a merge, never a silent move", () => {
  const live = { id: "other", role: "CUSTOMER", active: true, deletedAt: null };
  assert.equal(oauthLinkOutcome("me", null, "CUSTOMER"), "linked");
  assert.equal(oauthLinkOutcome("me", { ...live, deletedAt: new Date() }, "CUSTOMER"), "linked");
  assert.equal(oauthLinkOutcome("me", { ...live, id: "me" }, "CUSTOMER"), "already");
  assert.equal(oauthLinkOutcome("me", live, "CUSTOMER"), "merge");
  assert.equal(oauthLinkOutcome("me", { ...live, role: "STAFF" }, "CUSTOMER"), "taken");
  assert.equal(oauthLinkOutcome("me", { ...live, active: false }, "CUSTOMER"), "taken");
  // Staff accounts link their own login but are never merged.
  assert.equal(oauthLinkOutcome("me", live, "STAFF"), "taken");
});
