/**
 * What the staff Mini App shows to whom. It is the admin panel itself, so the same rules apply (lib/admin-nav.ts
 * for sections and tabs, lib/crm.ts for the Today tiles); this only names the few the spec asks to prove.
 * Pure, tested alone (staff-app-access.test.ts).
 */
import { adminNav, canSeeNavItem } from "./admin-nav";

type Actor = { role: string; permissions: readonly string[] };
const privileged = (role: string) => role === "FOUNDER" || role === "ADMIN";

/** The bottom tabs this person gets (More is always there). */
export function staffAppTabs(actor: Actor): string[] {
  return ["crm", "inbox", "requests", "orders"].filter(key => {
    const item = adminNav.find(entry => entry.key === key);
    return Boolean(item && canSeeNavItem(actor, item));
  });
}

/** "Money refunded" on an order: founders and admins, or staff with the PAYMENTS module (the API checks the same). */
export function canMarkRefunded(actor: Actor): boolean {
  return privileged(actor.role) || (actor.role === "STAFF" && actor.permissions.includes("PAYMENTS"));
}
