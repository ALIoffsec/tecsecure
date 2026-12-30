/**
 * Staff sign in on the same /login as everyone and then work only in the admin panel (spec 2026-12-06).
 * Pure rules, tested alone (staff-area.test.ts); src/proxy.ts sends a staff session away from site pages.
 */

/** Set beside a staff session (httpOnly, same lifetime) so the proxy can redirect without a database call.
 *  It only steers pages; every admin page and API still checks the real session and role. */
export const STAFF_HINT_COOKIE = "tecsecure_staff";

/** Set (for the browser session) when the admin panel runs inside the staff Mini App: a lapsed session signs in again through Telegram. */
export const STAFF_APP_COOKIE = "tecsecure_tma_staff";

/** Site pages the admin panel itself opens for staff, view only; each page still checks its own rights:
 *  an order's printable invoice and an invoice (PAYMENTS), a product page and a shop page. Not /products,
 *  /products/compare, /portal or anything else. */
const STAFF_VIEW_PAGES = [/^\/portal\/orders\/[^/]+\/invoice\/?$/, /^\/portal\/invoices\/[^/]+\/?$/, /^\/products\/(?!compare\/?$)[^/]+\/?$/, /^\/s\/[^/]+\/?$/];

/** The fetch metadata of a request (Sec-Fetch-Dest / Sec-Fetch-Site), when the browser sent it. */
export type StaffFetchMeta = { dest?: string | null; site?: string | null; /** `?theme=`: the theme picker's preview of the home page. */ themePreview?: boolean };

/** Paths a staff session may open: the admin panel, the API (each route checks its own rights), the staff
 *  Mini App, Next's own files, static files, the view-only pages above, and the home page only inside a
 *  same-origin frame (the admin panel's live home preview) or as the theme picker's preview (`/?theme=…`). Everything else redirects to /admin. */
export function staffAllowedPath(pathname: string, meta: StaffFetchMeta = {}): boolean {
  if (pathname === "/admin" || pathname.startsWith("/admin/")) return true;
  if (pathname.startsWith("/api/") || pathname.startsWith("/_next/")) return true;
  if (pathname === "/tg/staff" || pathname.startsWith("/tg/staff/")) return true;
  if (STAFF_VIEW_PAGES.some(pattern => pattern.test(pathname))) return true;
  if (pathname === "/" && meta.themePreview) return true;
  if (pathname === "/" && meta.dest === "iframe" && meta.site === "same-origin") return true;
  // Files such as /icon.svg, /manifest.webmanifest, /robots.txt.
  return /\/[^/]+\.[a-z0-9]{2,12}$/i.test(pathname);
}

/** A `next` a staff member may be sent on to after signing in: an admin page or the staff Mini App only. */
export function staffNextPath(value: unknown): string | null {
  if (typeof value !== "string" || value.length < 1 || value.length > 512 || !value.startsWith("/")) return null;
  if (/[\u0000- \u007f\\]/.test(value)) return null;
  if (/%(5c|2f|00)/i.test(value.split(/[?#]/, 1)[0])) return null;
  let url: URL;
  try { url = new URL(value, "https://next.invalid"); } catch { return null; }
  if (url.origin !== "https://next.invalid" || url.pathname.includes("//")) return null;
  const ok = url.pathname === "/admin" || url.pathname.startsWith("/admin/") || url.pathname === "/tg/staff" || url.pathname.startsWith("/tg/staff/");
  return ok ? url.pathname + url.search : null;
}

/** Hours a staff session lasts (customers keep 14 days). Replaces the old separate 30-minute admin access. */
export const STAFF_SESSION_HOURS = 12;

/**
 * An OAuth sign-in: a login already linked to an account signs in there (staff too: they linked it themselves
 * after their password check). A new login never creates or takes over a staff account; it creates a customer
 * account only when its email is not used by anyone.
 */
export function oauthSignIn(linked: { role: string } | null, emailOwner: { role: string } | null): "signIn" | "create" | "refuse" {
  if (linked) return "signIn";
  return emailOwner ? "refuse" : "create";
}
