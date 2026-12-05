import { permanentRedirect } from "next/navigation";
import { staffNextPath } from "@/lib/staff-area";

export const dynamic = "force-dynamic";

/**
 * Staff sign in on the common /login now (password, codes and linked OAuth all work for them). Old links and
 * bookmarks get a permanent (308) redirect; an admin page asked for as `next` is kept.
 */
export default async function StaffLoginPage({ searchParams }: { searchParams: Promise<{ next?: string | string[] }> }) {
  const { next } = await searchParams;
  const kept = staffNextPath(typeof next === "string" ? next : undefined);
  permanentRedirect(kept ? `/login?next=${encodeURIComponent(kept)}` : "/login");
}
