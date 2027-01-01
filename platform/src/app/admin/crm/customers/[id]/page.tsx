import { notFound } from "next/navigation";
import { requireAdminPage } from "@/lib/auth";
import { crmCustomer } from "@/lib/crm-server";
import { loadCrmPower } from "@/lib/crm-desk";
import { AdminCrmCustomer } from "@/components/admin-crm";

export const dynamic = "force-dynamic";
export const metadata = { title: { absolute: "Mijoz kartasi | Tecsecure" }, robots: { index: false, follow: false } };

/** Everything about one customer in one place, limited to the parts this staff member may see. */
export default async function AdminCrmCustomerPage({ params }: { params: Promise<{ id: string }> }) {
  const actor = await requireAdminPage();
  const data = await crmCustomer(actor, await loadCrmPower(actor), (await params).id);
  if (!data) notFound();
  // Merging accounts is for founders and admins only (the API checks it again).
  const canMerge = actor.role === "ADMIN" || actor.role === "FOUNDER";
  return <AdminCrmCustomer data={data} canMerge={canMerge} />;
}
