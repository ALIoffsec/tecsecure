import { redirect } from "next/navigation";
import { requireAdminPage } from "@/lib/auth";
import { loadCrmPower } from "@/lib/crm-desk";
import { PERIODS, crmTeam } from "@/lib/crm-requests";
import { AdminCrmTeam } from "@/components/crm/crm-team";

export const dynamic = "force-dynamic";
export const metadata = { title: { absolute: "Jamoa | Tecsecure" }, robots: { index: false, follow: false } };

/** The team's load and results, for the head of the team, admins and founders. */
export default async function AdminCrmTeamPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const actor = await requireAdminPage();
  const power = await loadCrmPower(actor);
  if (!power.team) redirect("/admin/crm");
  const { days } = await searchParams;
  return <AdminCrmTeam data={await crmTeam(PERIODS.find(period => String(period) === days) ?? 30)} periods={PERIODS} power={power} />;
}
