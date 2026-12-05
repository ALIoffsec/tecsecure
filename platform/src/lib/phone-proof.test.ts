import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { contactProvesPhone } from "./phone";
import { codeMatches, codeUsable, hashCode, phoneVerifyTarget } from "./otp";
import { deliverPhoneCode } from "./telegram-gateway";

const typed = "+998901234567";
const own = { chatId: "555", fromId: 555, contactUserId: 555, contactPhone: "998901234567", forwarded: false, typedPhone: typed };

test("a foreign number and a \"Yes\" never prove the number: the link button only links a chat", () => {
  // The bot's "✅ Ha, ulash" handler writes only the Telegram fields, never the phone or its proof.
  const webhook = readFileSync(new URL("../app/api/telegram/webhook/route.ts", import.meta.url), "utf8");
  const link = webhook.slice(webhook.indexOf("async function handleLinkCallback"), webhook.indexOf("async function handleAdminReply"));
  assert.ok(link.includes("telegramChatId: chatId"), "the link handler was found");
  assert.ok(!/phone/i.test(link.replace(/telegram/gi, "")), "the link handler must not touch the phone");
  // A shared contact of the person's own Telegram number that differs from the typed number proves nothing.
  assert.equal(contactProvesPhone({ ...own, contactPhone: "998907654321" }), false);
});

test("a contact proves the number only from the sender, for the sender, not forwarded, with the same number", () => {
  assert.equal(contactProvesPhone(own), true);
  assert.equal(contactProvesPhone({ ...own, contactPhone: "+998 90 123 45 67" }), true);
  // Someone else's contact card (user_id is that person) is refused.
  assert.equal(contactProvesPhone({ ...own, contactUserId: 777 }), false);
  // A contact card without a Telegram user behind it is refused.
  assert.equal(contactProvesPhone({ ...own, contactUserId: undefined }), false);
  // Another number than the one typed on the site is refused.
  assert.equal(contactProvesPhone({ ...own, contactPhone: "998901234568" }), false);
  // Forwarded from someone, or sent in a chat that is not the sender's own: refused.
  assert.equal(contactProvesPhone({ ...own, forwarded: true }), false);
  assert.equal(contactProvesPhone({ ...own, chatId: "-100200" }), false);
  assert.equal(contactProvesPhone({ ...own, fromId: undefined }), false);
});

test("a Gateway code sent to the typed number proves it when typed back right, in time; wrong or expired is refused", async () => {
  // The code goes to the typed number's own Telegram (Gateway) first.
  const sent: string[] = [];
  const result = await deliverPhoneCode(typed, "481516", "LOGIN", {
    gateway: async (phone, code) => { sent.push(`${phone}:${code}`); return "req-1"; },
    sms: async () => { throw new Error("SMS must not be used when Gateway works"); }
  });
  assert.equal(result.via, "gateway");
  assert.deepEqual(sent, [`${typed}:481516`]);
  // Typed back: right code for this account and number passes; anything else does not.
  const target = phoneVerifyTarget("user-1", typed);
  const stored = hashCode("481516", target);
  assert.equal(codeMatches(stored, "481516", target), true);
  assert.equal(codeMatches(stored, " 481516 ", target), true);
  assert.equal(codeMatches(stored, "481517", target), false);
  // The same code does not prove the number for another account.
  assert.equal(codeMatches(stored, "481516", phoneVerifyTarget("user-2", typed)), false);
  const now = new Date("2026-12-06T10:00:00Z");
  assert.equal(codeUsable({ consumedAt: null, expiresAt: new Date("2026-12-06T10:04:00Z"), attempts: 0 }, now), true);
  assert.equal(codeUsable({ consumedAt: null, expiresAt: new Date("2026-12-06T09:59:59Z"), attempts: 0 }, now), false);
  assert.equal(codeUsable({ consumedAt: new Date(), expiresAt: new Date("2026-12-06T10:04:00Z"), attempts: 0 }, now), false);
  assert.equal(codeUsable({ consumedAt: null, expiresAt: new Date("2026-12-06T10:04:00Z"), attempts: 5 }, now), false);
});
