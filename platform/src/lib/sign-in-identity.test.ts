import assert from "node:assert/strict";
import test from "node:test";
import { holderState } from "./sign-in-identity";

test("a deleted account never blocks a sign-in; a blocked one stays blocked", () => {
  assert.equal(holderState(null), "none");
  assert.equal(holderState(undefined), "none");
  // Deleted (also with active=false, as every deleted account is): the identifier is released, the sign-in goes on.
  assert.equal(holderState({ active: false, deletedAt: new Date() }), "deleted");
  assert.equal(holderState({ active: true, deletedAt: new Date() }), "deleted");
  // Blocked by staff: not deleted, so the person is told the account is blocked.
  assert.equal(holderState({ active: false, deletedAt: null }), "blocked");
  assert.equal(holderState({ active: true, deletedAt: null }), "ok");
});
