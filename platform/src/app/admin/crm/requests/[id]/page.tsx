import { notFound, redirect } from "next/navigation";
import { requireAdminPage } from "@/lib/auth";
import { crmCan } from "@/lib/crm-server";
import { loadCrmPower } from "@/lib/crm-desk";
import { crmChoices, crmRequest } from "@/lib/crm-requests";
import { AdminCrmRequest } from "@/components/crm/crm-request";

export const dynamic = "force-dynamic";
export const metadata = { title: { absolute: "Ariza | Tecsecure" }, robots: { index: false, follow: false } };

/** One request; out of the role's reach it does not exist. */
export default async function AdminCrmRequestPage({ params }: { params: Promise<{ id: string }> }) {
  const actor = await requireAdminPage();
  const power = await loadCrmPower(actor);
  if (power.scope === "NONE") redirect("/admin/crm");
  const [data, choices] = await Promise.all([crmRequest(power, actor.id, (await params).id), crmChoices()]);
  if (!data) notFound();
  // Sums on the order and the quote stay on the server for a role that does not see money.
  const shown = power.money ? data : { ...data, budget: null, serviceOrder: data.serviceOrder && { ...data.serviceOrder, subtotalMinor: 0, discountMinor: 0, totalMinor: 0, items: [] } };
  return <AdminCrmRequest key={`${data.card.id}-${data.card.visitAt}-${data.card.amountSom}`} data={shown} power={power} me={actor.id} choices={choices} canProject={crmCan(actor, "PROJECTS")} canPay={crmCan(actor, "PAYMENTS")} now={new Date().toISOString()} />;
}
