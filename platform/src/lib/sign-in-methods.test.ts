import assert from "node:assert/strict";
import test from "node:test";
import { canDisconnect, signInMethods } from "./sign-in-methods";

const facts = { passwordSet: false, realEmail: false, phoneVerified: false, phoneCodes: true, telegram: false, oauth: [] as string[] };

test("each connected way counts once; an unknown password or a stand-in email does not", () => {
  assert.deepEqual(signInMethods({ ...facts, telegram: true }), ["telegram"]);
  assert.deepEqual(signInMethods({ ...facts, passwordSet: true, realEmail: false }), []);
  assert.deepEqual(signInMethods({ ...facts, passwordSet: true, realEmail: true, phoneVerified: true, oauth: ["google"] }), ["password", "phone", "oauth:google"]);
  // A proved number signs in only while codes can be sent.
  assert.deepEqual(signInMethods({ ...facts, phoneVerified: true, phoneCodes: false }), []);
});

test("the last way in cannot be disconnected", () => {
  assert.equal(canDisconnect(["telegram"], "telegram"), false);
  assert.equal(canDisconnect(["telegram", "oauth:google"], "oauth:google"), true);
  assert.equal(canDisconnect(["phone"], "oauth:google"), false);
});
