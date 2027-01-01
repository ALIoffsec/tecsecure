import { redirect } from "next/navigation";
import { requireAdminPage } from "@/lib/auth";
import { loadCrmPower, loadCrmSettings } from "@/lib/crm-desk";
import { crmChoices, crmStaff } from "@/lib/crm-requests";
import { AdminCrmSettings } from "@/components/crm/crm-settings";

export const dynamic = "force-dynamic";
export const metadata = { title: { absolute: "CRM sozlamalari | Tecsecure" }, robots: { index: false, follow: false } };

/** Roles and distribution, for founders and admins. */
export default async function AdminCrmSettingsPage() {
  const actor = await requireAdminPage();
  const power = await loadCrmPower(actor);
  if (!power.settings) redirect("/admin/crm");
  const [staff, choices, settings] = await Promise.all([crmStaff(), crmChoices(), loadCrmSettings()]);
  return <AdminCrmSettings staff={staff} services={choices.services} settings={settings} power={power} />;
}
