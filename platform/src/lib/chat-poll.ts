/** How often an open chat asks for new messages: every 8 s, every 30 s after 5 quiet minutes. */
export const CHAT_POLL_FAST_MS = 8_000;
export const CHAT_POLL_SLOW_MS = 30_000;
export const CHAT_QUIET_MS = 5 * 60_000;

export function chatPollDelay(lastActivityAt: number, now: number): number {
  return now - lastActivityAt >= CHAT_QUIET_MS ? CHAT_POLL_SLOW_MS : CHAT_POLL_FAST_MS;
}

/** The newest message time, for "?after=" (null when there are none yet). */
export function newestAt(messages: { createdAt: string }[]): string | null {
  return messages.reduce<string | null>((latest, message) => !latest || Date.parse(message.createdAt) > Date.parse(latest) ? message.createdAt : latest, null);
}

/** New messages added once, in time order, whatever overlap the poll returned. */
export function mergeMessages<T extends { id: string; createdAt: string }>(current: T[], incoming: T[]): T[] {
  const seen = new Set(current.map(message => message.id));
  const added = incoming.filter(message => !seen.has(message.id));
  return added.length ? [...current, ...added].sort((a, b) => Date.parse(a.createdAt) - Date.parse(b.createdAt)) : current;
}

/** Seconds of overlap on every poll, so a message saved a moment before the cursor is never skipped. */
export const CHAT_POLL_OVERLAP_MS = 5_000;

/**
 * Where the next poll starts: the newest message the server itself returned (never one this browser just sent,
 * which may be newer than a staff reply not fetched yet), minus a small overlap. Null: ask for everything.
 */
export function pollCursor(fetched: { createdAt: string }[], overlapMs = CHAT_POLL_OVERLAP_MS): string | null {
  const newest = newestAt(fetched);
  return newest ? new Date(Date.parse(newest) - overlapMs).toISOString() : null;
}

/** Merge a poll result and say which messages were really new (by id), so repeats never count as new or unread. */
export function mergeNew<T extends { id: string; createdAt: string }>(current: T[], incoming: T[]): { messages: T[]; added: T[] } {
  const seen = new Set(current.map(message => message.id));
  const added = incoming.filter((message, index) => !seen.has(message.id) && incoming.findIndex(other => other.id === message.id) === index);
  return { messages: added.length ? mergeMessages(current, added) : current, added };
}

/**
 * Sends one after another: the next send starts only when the one before it has finished, so a second message
 * written while the first is on its way goes to the conversation the first one created, never to a new one.
 */
export function serialQueue() {
  let tail: Promise<unknown> = Promise.resolve();
  return function enqueue<T>(task: () => Promise<T>): Promise<T> {
    const run = tail.then(task, task);
    tail = run.catch(() => undefined);
    return run;
  };
}
