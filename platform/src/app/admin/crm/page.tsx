import { requireAdminPage } from "@/lib/auth";
import { crmSearch, crmToday } from "@/lib/crm-server";
import { loadCrmPower } from "@/lib/crm-desk";
import { crmChoices, crmDay } from "@/lib/crm-requests";
import { AdminCrmDay } from "@/components/crm/crm-day";

export const dynamic = "force-dynamic";
export const metadata = { title: { absolute: "CRM | Tecsecure" }, robots: { index: false, follow: false } };

/** The working day: what waits for this person, the other queues and the customer search. */
export default async function AdminCrmPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const actor = await requireAdminPage();
  const params = await searchParams;
  const q = typeof params.q === "string" ? params.q.trim().slice(0, 80) : "";
  const power = await loadCrmPower(actor);
  const [tiles, customers, day, choices] = await Promise.all([
    crmToday(actor, power),
    q ? crmSearch(actor, power, q) : [],
    power.scope === "NONE" ? null : crmDay(power, actor.id, params.team === "1"),
    power.create ? crmChoices() : null
  ]);
  return <AdminCrmDay day={day} tiles={tiles} customers={customers} q={q} power={power} me={actor.id} choices={choices} now={new Date().toISOString()} />;
}
