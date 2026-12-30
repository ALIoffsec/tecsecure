import { NextResponse, type NextRequest } from "next/server";
import { STAFF_HINT_COOKIE, staffAllowedPath } from "@/lib/staff-area";

/**
 * Two jobs, each only for the requests its matcher lets through:
 *
 * 1. This site has no Server Actions (no "use server" anywhere), so a request carrying a `Next-Action` header is
 *    a scanner probing Next.js. Left to Next, the urlencoded variant ended as a 500 that reached the team as
 *    "Saytda xato"; it gets a plain 400 here instead. If a Server Action is ever added, remove this part.
 * 2. Staff sign in on /login like everyone and then work only in the admin panel (spec 2026-12-06): a browser
 *    with the staff hint (set beside a staff session) is sent from site pages to /admin. The hint grants nothing;
 *    admin pages and APIs still check the real session and role, and a stale hint is cleared on the way back.
 */
export function proxy(request: NextRequest) {
  if (request.headers.has("next-action")) {
    return new Response("Bad request.", { status: 400, headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store" } });
  }
  if (request.cookies.has(STAFF_HINT_COOKIE) && !staffAllowedPath(request.nextUrl.pathname, { dest: request.headers.get("sec-fetch-dest"), site: request.headers.get("sec-fetch-site"), themePreview: request.nextUrl.searchParams.has("theme") })) {
    return NextResponse.redirect(new URL("/admin", request.nextUrl), 307);
  }
  return NextResponse.next();
}

export const config = {
  matcher: [
    // Any request with the header; ordinary traffic never reaches this part.
    { source: "/:path*", has: [{ type: "header", key: "next-action" }] },
    // Pages (not the API, the admin panel, the staff app, Next's files or static files) for a staff browser only.
    // "\\." in the string is the regex's literal dot; a single "\." would become "." (any character) and let every
    // path of two or more characters through unmatched. staff-area.test.ts checks the compiled matcher.
    { source: "/((?!api/|admin(?:/|$)|tg/staff(?:/|$)|_next/|.*\\.[a-zA-Z0-9]+$).*)", has: [{ type: "cookie", key: "tecsecure_staff" }] } // = STAFF_HINT_COOKIE (the matcher must be a literal)
  ]
};
