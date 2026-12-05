import assert from "node:assert/strict";
import test from "node:test";
import { emailVerifyTarget, passwordSetState } from "./password-set";

test("an account with a chosen password changes it with the old one", () => {
  assert.equal(passwordSetState({ passwordSet: true, email: "a@b.uz", emailVerifiedAt: null }), "change");
});

test("a Telegram, phone or OAuth account sets a password only with a real, proved email", () => {
  assert.equal(passwordSetState({ passwordSet: false, email: "tg-1a2b@accounts.tecsecure.invalid", emailVerifiedAt: null }), "needsEmail");
  assert.equal(passwordSetState({ passwordSet: false, email: "ali@mail.uz", emailVerifiedAt: null }), "needsEmailCheck");
  assert.equal(passwordSetState({ passwordSet: false, email: "ali@mail.uz", emailVerifiedAt: new Date() }), "set");
});

test("an email check code is bound to one account and one address", () => {
  assert.notEqual(emailVerifyTarget("u1", "Ali@Mail.uz"), emailVerifyTarget("u2", "ali@mail.uz"));
  assert.equal(emailVerifyTarget("u1", "Ali@Mail.uz"), emailVerifyTarget("u1", "ali@mail.uz"));
});
