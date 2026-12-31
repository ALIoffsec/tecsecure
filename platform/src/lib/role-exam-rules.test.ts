import assert from "node:assert/strict";
import test from "node:test";
import { canStartRoleExam, canSubmitReport, checkReview, roleExamCharge, roleExamDeadline, REPORT_GRACE_MS } from "./role-exam-rules";

const now = new Date("2026-12-01T10:00:00Z");
const base = { open: true, ready: true, attemptsAllowed: 2, now };

test("the deadline is whole days from the start", () => {
  assert.equal(roleExamDeadline(now, 5).toISOString(), "2026-12-06T10:00:00.000Z");
});

test("an exam starts only when open, ready and with an attempt left", () => {
  assert.deepEqual(canStartRoleExam({ ...base, attempts: [] }), { ok: true, attempt: 1 });
  assert.deepEqual(canStartRoleExam({ ...base, open: false, attempts: [] }), { ok: false, reason: "closed" });
  assert.deepEqual(canStartRoleExam({ ...base, ready: false, attempts: [] }), { ok: false, reason: "notReady" });
});

test("the dearer ticket opens the exam without the modules, and the paid voucher keeps its later attempts", () => {
  assert.deepEqual(canStartRoleExam({ ...base, ready: false, solo: true, attempts: [] }), { ok: true, attempt: 1 });
  assert.deepEqual(canStartRoleExam({ ...base, open: false, ready: false, solo: true, attempts: [] }), { ok: false, reason: "closed" });
  const resubmit = { attempt: 1, deadlineAt: now, submittedAt: now, decision: "RESUBMIT" };
  assert.deepEqual(canStartRoleExam({ ...base, ready: false, attempts: [resubmit] }), { ok: true, attempt: 2 });
});

test("a running or waiting attempt blocks a new one; a resubmit grade frees the second attempt", () => {
  const running = { attempt: 1, deadlineAt: new Date("2026-12-03T00:00:00Z"), submittedAt: null, decision: null };
  assert.deepEqual(canStartRoleExam({ ...base, attempts: [running] }), { ok: false, reason: "active" });
  const waiting = { ...running, deadlineAt: new Date("2026-11-20T00:00:00Z"), submittedAt: new Date("2026-11-19T00:00:00Z") };
  assert.deepEqual(canStartRoleExam({ ...base, attempts: [waiting] }), { ok: false, reason: "active" });
  const resubmit = { ...waiting, decision: "RESUBMIT" };
  assert.deepEqual(canStartRoleExam({ ...base, attempts: [resubmit] }), { ok: true, attempt: 2 });
  assert.deepEqual(canStartRoleExam({ ...base, attempts: [resubmit, { ...resubmit, attempt: 2 }] }), { ok: false, reason: "used" });
  assert.deepEqual(canStartRoleExam({ ...base, attempts: [{ ...waiting, decision: "PASSED" }] }), { ok: false, reason: "passed" });
});

test("a report goes in once, before the deadline plus a short grace", () => {
  const attempt = { attempt: 1, deadlineAt: now, submittedAt: null, decision: null };
  assert.equal(canSubmitReport(attempt, new Date(now.getTime() + REPORT_GRACE_MS)), true);
  assert.equal(canSubmitReport(attempt, new Date(now.getTime() + REPORT_GRACE_MS + 1)), false);
  assert.equal(canSubmitReport({ ...attempt, submittedAt: now }, now), false);
});

test("a grade needs a handed-in report, and a resubmit needs a comment", () => {
  const handed = { attempt: 1, deadlineAt: now, submittedAt: now, decision: null };
  assert.equal(checkReview({ ...handed, submittedAt: null }, "PASSED", "").ok, false);
  assert.equal(checkReview(handed, "RESUBMIT", "short").ok, false);
  assert.equal(checkReview(handed, "MAYBE", "").ok, false);
  assert.deepEqual(checkReview(handed, "PASSED", "  Good report  "), { ok: true, decision: "PASSED", feedback: "Good report" });
  assert.equal(checkReview({ ...handed, decision: "PASSED" }, "PASSED", "").ok, false);
});

test("the voucher is paid once, on the first attempt", () => {
  assert.equal(roleExamCharge(1, 300), 300);
  assert.equal(roleExamCharge(2, 300), 0);
  assert.equal(roleExamCharge(1, null), 0);
  assert.equal(roleExamCharge(1, 0), 0);
});
