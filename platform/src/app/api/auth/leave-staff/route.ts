import { cookies } from "next/headers";
import { STAFF_APP_COOKIE, STAFF_HINT_COOKIE } from "@/lib/staff-area";

export const runtime = "nodejs";

/**
 * Clears the staff hint when the session behind it is gone or no longer staff (signed out elsewhere, expired,
 * role changed), so the proxy stops sending the browser to /admin. Only two fixed destinations: no open redirect.
 */
export async function GET(request: Request) {
  const store = await cookies();
  store.delete(STAFF_HINT_COOKIE);
  // Inside the staff Mini App a lapsed session signs in again through Telegram, not the site's login page.
  const inStaffApp = store.get(STAFF_APP_COOKIE)?.value === "1";
  const to = new URL(request.url).searchParams.get("to") === "portal" ? "/portal" : inStaffApp ? "/tg/staff" : "/login";
  // A relative Location, so the address behind the reverse proxy never leaks into the redirect.
  return new Response(null, { status: 303, headers: { Location: to, "Cache-Control": "no-store" } });
}
