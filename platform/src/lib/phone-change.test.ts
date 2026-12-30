import assert from "node:assert/strict";
import test from "node:test";
import { decidePhoneAttach, phoneChangeNeedsReauth, phoneVerifyTarget, profileChangesPhone, replacesProvedPhone, requestedPhone } from "./phone-change";
import { decidePhoneSignIn, phoneOwner, type PhoneHolder } from "./phone";

const OLD = "+998901111111";
const NEW = "+998902222222";
let next = 0;
const holder = (over: Partial<PhoneHolder> = {}): PhoneHolder => ({
  id: `u${++next}`, role: "CUSTOMER", active: true, deletedAt: null, phone: NEW, phoneVerifiedAt: new Date("2026-01-01"), ...over
});

test("a code proves one number for one account only", () => {
  assert.notEqual(phoneVerifyTarget("a", NEW), phoneVerifyTarget("b", NEW), "another account");
  assert.notEqual(phoneVerifyTarget("a", NEW), phoneVerifyTarget("a", OLD), "another number");
  assert.equal(phoneVerifyTarget("a", NEW), phoneVerifyTarget("a", NEW));
});

test("the number to prove: the typed one, else the stored unproved one", () => {
  assert.equal(requestedPhone("90 222 22 22", { phone: OLD, verified: true }), NEW);
  assert.equal(requestedPhone("", { phone: OLD, verified: false }), OLD);
  assert.equal(requestedPhone(undefined, { phone: OLD, verified: true }), null, "a proved number needs no proof");
  assert.equal(requestedPhone("12345", { phone: null, verified: false }), null);
});

test("a new number needs the person to confirm it is them; the stored unproved one does not", () => {
  assert.equal(phoneChangeNeedsReauth({ phone: OLD, verified: true }, NEW), true, "replacing a proved number");
  assert.equal(phoneChangeNeedsReauth({ phone: null, verified: false }, NEW), true, "adding a first number");
  assert.equal(phoneChangeNeedsReauth({ phone: "90 111 11 11", verified: false }, OLD), false, "proving the stored one");
  assert.equal(phoneChangeNeedsReauth({ phone: OLD, verified: false }, NEW), true, "another number than the stored one");
});

test("the profile form cannot change the number", () => {
  assert.equal(profileChangesPhone(OLD, undefined), false, "not sent");
  assert.equal(profileChangesPhone(OLD, "90 111 11 11"), false, "same number, other spelling");
  assert.equal(profileChangesPhone(null, ""), false);
  assert.equal(profileChangesPhone(OLD, NEW), true);
  assert.equal(profileChangesPhone(OLD, ""), true, "clearing");
  assert.equal(profileChangesPhone(null, NEW), true, "adding");
});

test("a proved number is never moved; a customer may merge, staff never", () => {
  const self = { id: "me", role: "CUSTOMER" };
  assert.deepEqual(decidePhoneAttach(self, []), { kind: "attach" });
  assert.deepEqual(decidePhoneAttach(self, [holder({ id: "me" })]), { kind: "attach" });
  assert.deepEqual(decidePhoneAttach(self, [holder({ id: "x", phoneVerifiedAt: null })]), { kind: "attach" }, "typed elsewhere only");
  assert.deepEqual(decidePhoneAttach(self, [holder({ id: "x" })]), { kind: "merge", otherId: "x" });
  assert.deepEqual(decidePhoneAttach(self, [holder({ id: "x", role: "STAFF" })]), { kind: "elsewhere" }, "the other is staff");
  assert.deepEqual(decidePhoneAttach({ id: "me", role: "ADMIN" }, [holder({ id: "x" })]), { kind: "elsewhere" }, "staff is never merged");
  assert.deepEqual(decidePhoneAttach({ id: "me", role: "STAFF" }, []), { kind: "attach" }, "staff can attach a free number");
  assert.deepEqual(decidePhoneAttach(self, [holder({ id: "x", active: false })]), { kind: "elsewhere" });
  assert.deepEqual(decidePhoneAttach(self, [holder({ id: "x" }), holder({ id: "y" })]), { kind: "elsewhere" });
});

test("replacing a proved number is a security change; proving the first one is not", () => {
  assert.equal(replacesProvedPhone({ phone: OLD, verified: true }, NEW), true);
  assert.equal(replacesProvedPhone({ phone: OLD, verified: false }, NEW), false);
  assert.equal(replacesProvedPhone({ phone: null, verified: false }, NEW), false);
});

test("an old unproved number counts for nothing in sign-in", () => {
  const typedOnly = holder({ phoneVerifiedAt: null });
  assert.equal(phoneOwner([typedOnly], NEW), null);
  assert.deepEqual(decidePhoneSignIn([typedOnly], NEW), { kind: "choose" });
});
