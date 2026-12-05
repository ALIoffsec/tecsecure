import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { MERGE_KEEPS, MERGE_MOVES, mergeBlockers, mergeTransfer, moveSql, subscriptionToKeep, type MergeSide } from "./account-merge-rules";

const side = (over: Partial<MergeSide> = {}): MergeSide => ({
  id: "a", role: "CUSTOMER", active: true, deletedAt: null, twoFactor: false, shopOwner: false, walletBalanceMinor: 0, rewardPoints: 0,
  pendingWallet: 0, openOrderPayments: 0, openDisputes: 0, pendingInvoicePayments: 0, paymePending: 0, ...over
});

test("two live customer accounts with nothing open can be merged", () => {
  assert.deepEqual(mergeBlockers(side({ id: "k" }), side({ id: "d", walletBalanceMinor: 5_000_00, rewardPoints: 40 })), []);
});

test("staff, shop owners, deleted, blocked, two-factor and open money stop a merge, with the reason", () => {
  assert.deepEqual(mergeBlockers(side({ id: "x" }), side({ id: "x" })), ["same"]);
  assert.ok(mergeBlockers(side({ id: "k", role: "STAFF" }), side({ id: "d" })).includes("staff"));
  assert.ok(mergeBlockers(side({ id: "k" }), side({ id: "d", role: "ADMIN" })).includes("staff"));
  assert.ok(mergeBlockers(side({ id: "k" }), side({ id: "d", shopOwner: true })).includes("shopOwner"));
  assert.ok(mergeBlockers(side({ id: "k" }), side({ id: "d", deletedAt: new Date(), active: false })).includes("deleted"));
  assert.ok(mergeBlockers(side({ id: "k", active: false }), side({ id: "d" })).includes("blocked"));
  assert.ok(mergeBlockers(side({ id: "k" }), side({ id: "d", twoFactor: true })).includes("twoFactor"));
  // The account that stays may have two-factor: it signs in with it as usual.
  assert.deepEqual(mergeBlockers(side({ id: "k", twoFactor: true }), side({ id: "d" })), []);
  for (const field of ["pendingWallet", "openOrderPayments", "openDisputes", "pendingInvoicePayments", "paymePending"] as const) {
    assert.ok(mergeBlockers(side({ id: "k" }), side({ id: "d", [field]: 1 })).includes(field), field);
    assert.ok(mergeBlockers(side({ id: "k", [field]: 1 }), side({ id: "d" })).includes(field), field);
  }
  assert.ok(mergeBlockers(side({ id: "k", walletBalanceMinor: 2_147_000_000 }), side({ id: "d", walletBalanceMinor: 1_000_000 })).includes("walletLimit"));
});

test("money and TEC pass as amounts for ledger lines; nothing negative moves", () => {
  assert.deepEqual(mergeTransfer({ walletBalanceMinor: 12_500_00, rewardPoints: 30 }), { walletMinor: 12_500_00, tec: 30 });
  assert.deepEqual(mergeTransfer({ walletBalanceMinor: -5, rewardPoints: -1 }), { walletMinor: 0, tec: 0 });
});

test("the longer learning subscription stays", () => {
  const soon = { endsAt: new Date("2027-01-01") }, later = { endsAt: new Date("2027-06-01") };
  assert.equal(subscriptionToKeep(null, null), "none");
  assert.equal(subscriptionToKeep(soon, null), "keep");
  assert.equal(subscriptionToKeep(null, soon), "drop");
  assert.equal(subscriptionToKeep(soon, later), "drop");
  assert.equal(subscriptionToKeep(later, soon), "keep");
});

test("rows that would clash with a unique key stay behind; keep's row wins", () => {
  assert.equal(moveSql({ model: "Order", column: "customerId" }), `UPDATE "Order" SET "customerId" = $1 WHERE "customerId" = $2`);
  const progress = moveSql({ model: "LearningProgress", column: "userId", unique: ["moduleSlug", "sectionIndex"] });
  assert.match(progress, /NOT EXISTS \(SELECT 1 FROM "LearningProgress" k WHERE k\."userId" = \$1 AND k\."moduleSlug" IS NOT DISTINCT FROM "LearningProgress"\."moduleSlug" AND k\."sectionIndex" IS NOT DISTINCT FROM "LearningProgress"\."sectionIndex"\)/);
});

test("every table that points at a user is either moved or deliberately left, and unique keys match the schema", () => {
  const schema = readFileSync(new URL("../../prisma/schema.prisma", import.meta.url), "utf8");
  const handled = new Set([...MERGE_MOVES.map(move => `${move.model}.${move.column}`), ...Object.keys(MERGE_KEEPS)]);
  let seen = 0;
  for (const model of schema.matchAll(/^model (\w+) \{([\s\S]*?)^\}/gm)) {
    const [, name, body] = model;
    for (const line of body.split("\n")) {
      const relation = /^\s*\w+\s+User\??\s+@relation\([^)]*fields: \[(\w+)\]/.exec(line);
      if (relation) seen += 1;
      if (relation) assert.ok(handled.has(`${name}.${relation[1]}`), `${name}.${relation[1]} is not handled by the merge`);
    }
    const move = MERGE_MOVES.find(item => item.model === name);
    if (move?.unique) {
      const key = `@@unique([${[move.column, ...move.unique].join(", ")}])`;
      const alt = `@@unique([${[...move.unique, move.column].join(", ")}])`;
      assert.ok(body.includes(key) || body.includes(alt), `${name} unique key ${key}`);
    }
  }
  // The scan really read the schema (every relation in it, not none).
  assert.ok(seen >= handled.size - 1, `found ${seen} user relations`);
});
