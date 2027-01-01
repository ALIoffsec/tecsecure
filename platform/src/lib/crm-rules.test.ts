import assert from "node:assert/strict";
import test from "node:test";
import { addWorkingMinutes, attentionOf, canHandOver, canSeeRequest, crmPower, defaultCrmSettings, followsProject, forecast, funnel, lossCheck, overdueStep, parseCrmSettings, pickAssignee, winRate, type Candidate } from "./crm-rules";

const staff = { role: "STAFF", permissions: ["REQUESTS"] };
const now = new Date("2027-01-04T06:00:00Z"); // Monday 11:00 in Tashkent
const person = (id: string, over: Partial<Candidate> = {}): Candidate => ({ id, receives: true, available: true, awayUntil: null, capacity: 0, open: 0, serviceIds: [], regions: [], lastAssignedAt: null, ...over });
const lead = { serviceId: null, place: null, previousAssigneeId: null };
const turn = { method: "TURN", sticky: true } as const;

test("roles: a manager sees their own and free requests, a technician only their jobs, the head all", () => {
  const manager = crmPower(staff, "MANAGER"), technician = crmPower(staff, "TECHNICIAN"), head = crmPower(staff, "HEAD");
  const mine = { assigneeId: "me", technicianId: null }, other = { assigneeId: "x", technicianId: null }, free = { assigneeId: null, technicianId: null }, job = { assigneeId: "x", technicianId: "me" };
  assert.deepEqual([mine, other, free, job].map(request => canSeeRequest(manager, "me", request)), [true, false, true, true]);
  assert.deepEqual([mine, other, free, job].map(request => canSeeRequest(technician, "me", request)), [true, false, false, true]);
  assert.ok([mine, other, free, job].every(request => canSeeRequest(head, "me", request)));
  assert.equal(head.team && !head.settings, true);
  assert.equal(technician.money || crmPower(staff, "OPERATOR").money, false);
  assert.deepEqual([...technician.statuses], ["IN_PROGRESS", "COMPLETED"]);
  assert.equal(crmPower(staff, "OPERATOR").statuses.includes("APPROVED"), false);
});

test("roles: without the module nothing opens; staff without a role keep what they had; admins do everything", () => {
  assert.equal(crmPower({ role: "STAFF", permissions: ["NEWS"] }, "HEAD").scope, "NONE");
  assert.equal(crmPower({ role: "CUSTOMER", permissions: ["REQUESTS"] }, "HEAD").scope, "NONE");
  const before = crmPower(staff, null);
  assert.equal(before.scope === "ALL" && before.assign && !before.team && !before.settings, true);
  const admin = crmPower({ role: "ADMIN", permissions: [] }, "TECHNICIAN");
  assert.equal(admin.scope === "ALL" && admin.settings && admin.team, true);
});

test("handing over: a manager takes free ones and gives back their own, nothing else", () => {
  const manager = crmPower(staff, "MANAGER");
  assert.equal(canHandOver(manager, "me", null, "me"), true);
  assert.equal(canHandOver(manager, "me", "me", null), true);
  assert.equal(canHandOver(manager, "me", "x", "me"), false);
  assert.equal(canHandOver(manager, "me", "me", "x"), false);
  assert.equal(canHandOver(crmPower(staff, "TECHNICIAN"), "me", null, "me"), false);
  assert.equal(canHandOver(crmPower(staff, "OPERATOR"), "me", "x", "y"), true);
});

test("in turn: the one waiting longest, never someone away, full, not receiving or skipped", () => {
  const people = [person("a", { lastAssignedAt: new Date("2027-01-04T05:00:00Z") }), person("b", { lastAssignedAt: new Date("2027-01-04T04:00:00Z") }), person("c")];
  assert.deepEqual(pickAssignee(people, lead, turn, now), { id: "c", reason: "TURN" });
  assert.equal(pickAssignee(people, lead, turn, now, ["c"])?.id, "b");
  assert.equal(pickAssignee([person("a", { available: false }), person("b", { capacity: 2, open: 2 }), person("c", { receives: false })], lead, turn, now), null);
  // An away time that has passed brings the person back by itself.
  assert.equal(pickAssignee([person("a", { available: false, awayUntil: new Date("2027-01-04T05:00:00Z") })], lead, turn, now)?.id, "a");
  assert.equal(pickAssignee([person("a", { awayUntil: new Date("2027-01-05T05:00:00Z") })], lead, turn, now), null);
});

test("by load: the smallest share of their limit first", () => {
  assert.equal(pickAssignee([person("a", { capacity: 10, open: 5 }), person("b", { capacity: 4, open: 1 })], lead, { method: "LOAD", sticky: true }, now)?.id, "b");
});

test("service and city narrow the choice; with no specialist those who take everything get it", () => {
  const people = [person("all"), person("cam", { serviceIds: ["cctv"] }), person("net", { serviceIds: ["net"], regions: ["Samarqand"] })];
  assert.deepEqual(pickAssignee(people, { ...lead, serviceId: "cctv" }, turn, now), { id: "cam", reason: "SKILL" });
  assert.equal(pickAssignee(people, { ...lead, serviceId: "other" }, turn, now)?.id, "all");
  assert.equal(pickAssignee([person("a", { regions: ["Farg‘ona"] }), person("b", { regions: ["Toshkent"] })], { ...lead, place: "FARG'ONA shahri, Mustaqillik 5" }, turn, now)?.id, "a");
  // Only specialists of other services are at work: better one of them than nobody.
  assert.equal(pickAssignee([person("net", { serviceIds: ["net"] })], { ...lead, serviceId: "cctv" }, turn, now)?.id, "net");
});

test("a returning customer goes to the same person while they are at work", () => {
  const people = [person("a"), person("b", { capacity: 1, open: 1 })];
  assert.deepEqual(pickAssignee(people, { ...lead, previousAssigneeId: "b" }, turn, now), { id: "b", reason: "RETURNING" });
  assert.equal(pickAssignee([person("a"), person("b", { available: false })], { ...lead, previousAssigneeId: "b" }, turn, now)?.id, "a");
  assert.equal(pickAssignee(people, { ...lead, previousAssigneeId: "b" }, { method: "TURN", sticky: false }, now)?.id, "a");
});

test("deadlines count working time only, in Tashkent", () => {
  const due = (from: string, minutes: number) => addWorkingMinutes(new Date(from), minutes, defaultCrmSettings).toISOString();
  assert.equal(due("2027-01-04T06:00:00Z", 30), "2027-01-04T06:30:00.000Z");
  // Monday 17:50: ten minutes today, twenty tomorrow from 09:00.
  assert.equal(due("2027-01-04T12:50:00Z", 30), "2027-01-05T04:20:00.000Z");
  // At night the clock starts in the morning.
  assert.equal(due("2027-01-04T22:00:00Z", 30), "2027-01-05T04:30:00.000Z");
  // Saturday evening: Sunday is a day off.
  assert.equal(due("2027-01-09T14:00:00Z", 30), "2027-01-11T04:30:00.000Z");
});

test("an unanswered request passes on while it may, then the head hears", () => {
  assert.equal(overdueStep({ reassignCount: 0 }, defaultCrmSettings, true), "PASS");
  assert.equal(overdueStep({ reassignCount: 1 }, defaultCrmSettings, true), "TELL_HEAD");
  assert.equal(overdueStep({ reassignCount: 0 }, defaultCrmSettings, false), "TELL_HEAD");
  assert.equal(overdueStep({ reassignCount: 0 }, { auto: false, passes: 3 }, true), "TELL_HEAD");
});

test("attention: late reply, late step, no next step, stuck; closed ones are left alone", () => {
  const base = { status: "CONTACTED" as const, responseDueAt: null, firstResponseAt: now, stageChangedAt: now, createdAt: now, nextTaskAt: null };
  assert.deepEqual(attentionOf(base, now, 7), ["NO_TASK"]);
  assert.deepEqual(attentionOf({ ...base, nextTaskAt: new Date("2027-01-05T06:00:00Z") }, now, 7), []);
  assert.deepEqual(attentionOf({ ...base, nextTaskAt: new Date("2027-01-04T05:00:00Z"), stageChangedAt: new Date("2026-12-20T00:00:00Z") }, now, 7), ["TASK_LATE", "STUCK"]);
  assert.deepEqual(attentionOf({ ...base, status: "NEW", firstResponseAt: null, responseDueAt: new Date("2027-01-04T05:00:00Z") }, now, 7), ["LATE"]);
  assert.deepEqual(attentionOf({ ...base, status: "REJECTED", stageChangedAt: new Date("2026-01-01T00:00:00Z") }, now, 7), []);
});

test("a loss needs a reason from the list; other moves carry none", () => {
  assert.deepEqual(lossCheck("REJECTED", "PRICE"), { ok: true, reason: "PRICE" });
  assert.deepEqual(lossCheck("CANCELLED", undefined), { ok: false });
  assert.deepEqual(lossCheck("REJECTED", "nonsense"), { ok: false });
  assert.deepEqual(lossCheck("APPROVED", "PRICE"), { ok: true, reason: null });
});

test("a project's steps move its request forward only", () => {
  assert.equal(followsProject("NEW", "QUOTATION_SENT"), true);
  assert.equal(followsProject("QUOTATION_SENT", "APPROVED"), true);
  assert.equal(followsProject("IN_PROGRESS", "APPROVED"), false);
  assert.equal(followsProject("REJECTED", "APPROVED"), false);
  assert.equal(followsProject("QUOTATION_SENT", "QUOTATION_SENT"), false);
});

test("results: win rate, expected income and the funnel", () => {
  assert.equal(winRate(0, 0), null);
  assert.equal(winRate(3, 1), 75);
  assert.equal(forecast({ quoted: 10_000_000, accepted: 5_000_000, done: 99 }, defaultCrmSettings.chances), 9_000_000);
  assert.deepEqual(funnel({ 0: 5, 1: 3, 5: 2 }).map(step => step.count), [10, 5, 2, 2, 2, 2]);
});

test("settings: broken or partial values fall back to the defaults", () => {
  assert.deepEqual(parseCrmSettings("{"), defaultCrmSettings);
  assert.equal(parseCrmSettings('{"replyMinutes":15}').replyMinutes, 15);
  assert.deepEqual(parseCrmSettings('{"workStart":"19:00"}'), defaultCrmSettings);
});
