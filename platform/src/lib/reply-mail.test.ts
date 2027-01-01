import assert from "node:assert/strict";
import test from "node:test";
import { replyMail } from "./reply-mail-text";

const account = { email: "a@example.com", emailVerifiedAt: new Date(), active: true, deletedAt: null };

test("a confirmed address gets the words of the reply", () => {
  const mail = replyMail(account, "TS-1", "Ertaga boramiz");
  assert.ok(mail?.text.includes("Ertaga boramiz"));
  assert.ok(mail?.subject.includes("TS-1"));
});

test("an unconfirmed address only learns that a reply exists", () => {
  const mail = replyMail({ ...account, emailVerifiedAt: null }, "TS-1", "Ertaga boramiz");
  assert.ok(mail && !mail.text.includes("Ertaga boramiz"));
});

test("stand-in addresses and closed accounts get nothing", () => {
  assert.equal(replyMail({ ...account, email: "tg-1@telegram.invalid" }, "TS-1", "x"), null);
  assert.equal(replyMail({ ...account, active: false }, "TS-1", "x"), null);
  assert.equal(replyMail({ ...account, deletedAt: new Date() }, "TS-1", "x"), null);
});
