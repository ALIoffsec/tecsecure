import { requireAdminPage } from "@/lib/auth";
import { AdminMore } from "@/components/admin-more";

export const dynamic = "force-dynamic";
export const metadata = { title: { absolute: "Yana | Tecsecure" }, robots: { index: false, follow: false } };

/** The staff Mini App's "More" tab (the grouped admin menu as a page). */
export default async function AdminMorePage() {
  const actor = await requireAdminPage();
  return <AdminMore role={actor.role} permissions={actor.permissions} />;
}
