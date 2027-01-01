import { redirect } from "next/navigation";
import { requireAdminPage } from "@/lib/auth";
import { loadCrmPower } from "@/lib/crm-desk";
import { crmChoices, crmRequests, readCrmFilter } from "@/lib/crm-requests";
import { AdminCrmRequests } from "@/components/crm/crm-board";

export const dynamic = "force-dynamic";
export const metadata = { title: { absolute: "Arizalar | Tecsecure" }, robots: { index: false, follow: false } };

/** The requests this person's role reaches, as a board or a list. */
export default async function AdminCrmRequestsPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const actor = await requireAdminPage();
  const power = await loadCrmPower(actor);
  if (power.scope === "NONE") redirect("/admin/crm");
  const filter = readCrmFilter(await searchParams);
  const [{ cards, total }, choices] = await Promise.all([crmRequests(power, actor.id, filter), crmChoices()]);
  return <AdminCrmRequests cards={cards} total={total} filter={filter} power={power} me={actor.id} choices={choices} now={new Date().toISOString()} />;
}
