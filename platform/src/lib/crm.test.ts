import assert from "node:assert/strict";
import test from "node:test";
import { PIPELINE, moveTarget, sortTimeline, stageOf, statusesOf } from "./crm";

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
