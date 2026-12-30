import assert from "node:assert/strict";
import test from "node:test";
import { labsView } from "./labs-view";

test("labs filter: only labs and CTF remain", () => {
  assert.equal(labsView("ctf"), "ctf");
  assert.equal(labsView(undefined), "labs");
  assert.equal(labsView("practice"), "labs");
  assert.equal(labsView("anything"), "labs");
});
