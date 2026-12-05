import assert from "node:assert/strict";
import test from "node:test";
import { canAssign, canHandle } from "./assignment";

const staff = (over: Partial<{ id: string; role: string; active: boolean; deletedAt: Date | null; permissions: string[] }> = {}) =>
  ({ id: "s", role: "STAFF", active: true, deletedAt: null, permissions: ["REQUESTS"], ...over });

test("requests go only to staff who can open requests; the inbox to any staff member", () => {
  assert.equal(canHandle(staff(), "request"), true);
  assert.equal(canHandle(staff({ permissions: ["NEWS"] }), "request"), false);
  assert.equal(canHandle(staff({ permissions: [] }), "conversation"), true);
  assert.equal(canHandle(staff({ role: "ADMIN", permissions: [] }), "request"), true);
  assert.equal(canHandle(staff({ role: "CUSTOMER" }), "conversation"), false);
  assert.equal(canHandle(staff({ active: false }), "request"), false);
});

test("an assignment needs a permitted actor and a permitted assignee; clearing it is always allowed for them", () => {
  assert.equal(canAssign(staff(), staff({ id: "b" }), "request"), true);
  assert.equal(canAssign(staff(), staff({ id: "b", permissions: ["NEWS"] }), "request"), false);
  assert.equal(canAssign(staff({ permissions: ["NEWS"] }), staff({ id: "b" }), "request"), false);
  assert.equal(canAssign(staff(), null, "request"), true);
  assert.equal(canAssign(staff(), staff({ id: "c", role: "CUSTOMER" }), "conversation"), false);
});
