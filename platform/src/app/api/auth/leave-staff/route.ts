import { cookies } from "next/headers";
import { STAFF_HINT_COOKIE } from "@/lib/staff-area";

export const runtime = "nodejs";

/**
 * Clears the staff hint when the session behind it is gone or no longer staff (signed out elsewhere, expired,
 * role changed), so the proxy stops sending the browser to /admin. Only two fixed destinations: no open redirect.
 */
export async function GET(request: Request) {
  (await cookies()).delete(STAFF_HINT_COOKIE);
  const to = new URL(request.url).searchParams.get("to") === "portal" ? "/portal" : "/login";
  // A relative Location, so the address behind the reverse proxy never leaks into the redirect.
  return new Response(null, { status: 303, headers: { Location: to, "Cache-Control": "no-store" } });
}
