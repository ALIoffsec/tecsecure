import assert from "node:assert/strict";
import test from "node:test";
import { PIPELINE, crmAccess, moveTarget, shortReference, sortTimeline, stageOf, statusesOf } from "./crm";

test("every active request status sits in exactly one stage; closed ones leave the board", () => {
  const seen = PIPELINE.flatMap(stage => statusesOf(stage));
  assert.equal(new Set(seen).size, seen.length);
  assert.equal(stageOf("NEW"), "new");
  assert.equal(stageOf("CONTACTED"), "review");
  assert.equal(stageOf("QUOTATION_SENT"), "quoted");
  assert.equal(stageOf("REJECTED"), null);
  assert.equal(stageOf("CANCELLED"), null);
});

test("a drag follows the request rules: allowed moves only, no skipping", () => {
  assert.equal(moveTarget("NEW", "review"), "UNDER_REVIEW");
  assert.equal(moveTarget("UNDER_REVIEW", "quoted"), "QUOTATION_SENT");
  assert.equal(moveTarget("QUOTATION_SENT", "accepted"), "APPROVED");
  assert.equal(moveTarget("APPROVED", "working"), "IN_PROGRESS");
  assert.equal(moveTarget("IN_PROGRESS", "done"), "COMPLETED");
  assert.equal(moveTarget("NEW", "done"), null);
  assert.equal(moveTarget("COMPLETED", "working"), null);
  assert.equal(moveTarget("CONTACTED", "review"), null);
  assert.equal(moveTarget("CONTACTED", "accepted"), "APPROVED");
});

test("the timeline is newest first", () => {
  const sorted = sortTimeline([{ at: "2026-11-01T10:00:00Z", kind: "request", title: "a" }, { at: "2026-11-03T10:00:00Z", kind: "order", title: "b" }]);
  assert.deepEqual(sorted.map(entry => entry.title), ["b", "a"]);
});

test("customer data opens only with a CRM module; conversations follow the inbox rule", () => {
  const none = crmAccess({ role: "STAFF", permissions: ["NEWS", "CONTENT"] });
  assert.equal(none.customers, false);
  assert.equal(none.REQUESTS, false);
  assert.equal(none.conversations, true);
  const requests = crmAccess({ role: "STAFF", permissions: ["REQUESTS"] });
  assert.equal(requests.customers, true);
  assert.equal(requests.REQUESTS, true);
  assert.equal(requests.PAYMENTS, false);
  assert.equal(requests.WALLET, false);
  const admin = crmAccess({ role: "ADMIN", permissions: [] });
  assert.equal(admin.customers, true);
  assert.equal(admin.PAYMENTS && admin.WALLET && admin.PRODUCTS && admin.PROJECTS, true);
  const customer = crmAccess({ role: "CUSTOMER", permissions: ["REQUESTS"] });
  assert.equal(customer.customers, false);
  assert.equal(customer.conversations, false);
});

test("a card shows the last six characters of a long reference", () => {
  assert.equal(shortReference("REQ-20261204-AB12CD"), "…AB12CD");
  assert.equal(shortReference("R-123"), "R-123");
});
