import assert from "node:assert/strict";
import test from "node:test";
import { readGoogleClientAnswer } from "./google-client-check";

test("Google's answer tells a wrong secret from a wrong client and an accepted one", () => {
  assert.equal(readGoogleClientAnswer({ error: "invalid_client", error_description: "The provided client secret is invalid." }), "badSecret");
  assert.equal(readGoogleClientAnswer({ error: "invalid_client", error_description: "The OAuth client was not found." }), "badClient");
  assert.equal(readGoogleClientAnswer({ error: "invalid_grant", error_description: "Malformed auth code." }), "ok");
  assert.equal(readGoogleClientAnswer({ error: "temporarily_unavailable" }), "unknown");
  assert.equal(readGoogleClientAnswer(null), "unknown");
});
