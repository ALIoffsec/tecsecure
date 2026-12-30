import assert from "node:assert/strict";
import test from "node:test";
import { chatPollDelay, mergeMessages, mergeNew, newestAt, pollCursor, serialQueue } from "./chat-poll";

test("poll every 8 s, every 30 s after five quiet minutes", () => {
  assert.equal(chatPollDelay(0, 60_000), 8_000);
  assert.equal(chatPollDelay(0, 5 * 60_000), 30_000);
});

test("polled messages are added once and in order", () => {
  const a = { id: "a", createdAt: "2026-12-31T10:00:00Z" };
  const b = { id: "b", createdAt: "2026-12-31T10:01:00Z" };
  assert.deepEqual(mergeMessages([a], [a, b]), [a, b]);
  const same = [a, b];
  assert.equal(mergeMessages(same, [b]), same);
  assert.equal(newestAt([b, a]), b.createdAt);
  assert.equal(newestAt([]), null);
});

test("the poll cursor comes only from fetched messages, with overlap, so a staff reply before our own send is not lost", () => {
  // Staff replied at 10:00:10; we sent at 10:00:20 (kept locally, not part of the fetched list).
  const fetched = [{ id: "s0", createdAt: "2026-12-31T10:00:00.000Z" }];
  const cursor = pollCursor(fetched);
  assert.equal(cursor, "2026-12-31T09:59:55.000Z");
  assert.ok(Date.parse("2026-12-31T10:00:10.000Z") > Date.parse(cursor!));
  assert.equal(pollCursor([]), null);
});

test("overlapping polls add nothing twice and report only really new messages", () => {
  const a = { id: "a", createdAt: "2026-12-31T10:00:00Z" };
  const b = { id: "b", createdAt: "2026-12-31T10:00:10Z" };
  const first = mergeNew([a], [a, b, b]);
  assert.deepEqual(first.added, [b]);
  assert.deepEqual(first.messages, [a, b]);
  const again = mergeNew(first.messages, [a, b]);
  assert.deepEqual(again.added, []);
  assert.equal(again.messages, first.messages);
});

test("sends run one after another and the second sees the conversation the first created", async () => {
  const enqueue = serialQueue();
  let conversationId: string | null = null;
  const created: string[] = [];
  const send = (text: string) => enqueue(async () => {
    const target = conversationId;
    await new Promise(resolve => setTimeout(resolve, text === "first" ? 20 : 0));
    if (!target) { conversationId = `c${created.length + 1}`; created.push(conversationId); }
    return { text, target: target ?? conversationId };
  });
  const [one, two] = await Promise.all([send("first"), send("second")]);
  assert.deepEqual(created, ["c1"]);
  assert.equal(one.target, "c1");
  assert.equal(two.target, "c1");
});

test("a failed send does not block the next one", async () => {
  const enqueue = serialQueue();
  const failed = enqueue(async () => { throw new Error("offline"); });
  await assert.rejects(failed);
  assert.equal(await enqueue(async () => "ok"), "ok");
});
