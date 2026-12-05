/**
 * Who may be put in charge of a request or a conversation, and who may take it: pure rules, tested alone
 * (assignment.test.ts). Founders and admins may assign anyone on the team; other staff may take a job
 * themselves or hand it back, and assign to colleagues who can open that kind of work.
 */
type Person = { id: string; role: string; active: boolean; deletedAt?: Date | null; permissions: readonly string[] };

const privileged = (role: string) => role === "FOUNDER" || role === "ADMIN";

/** Whether `person` can open this kind of work at all (requests need the REQUESTS module; the inbox is for every staff member). */
export function canHandle(person: Person, kind: "request" | "conversation"): boolean {
  if (!person.active || person.deletedAt || person.role === "CUSTOMER") return false;
  if (kind === "conversation" || privileged(person.role)) return true;
  return person.permissions.includes("REQUESTS");
}

/** Whether `actor` may set the assignee to `target` (null = nobody). */
export function canAssign(actor: Person, target: Person | null, kind: "request" | "conversation"): boolean {
  if (!canHandle(actor, kind)) return false;
  if (target === null) return true;
  return canHandle(target, kind);
}
