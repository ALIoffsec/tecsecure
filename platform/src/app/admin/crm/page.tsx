import { requireAdminPage } from "@/lib/auth";
import { crmCan, crmPipeline, crmSearch, crmToday } from "@/lib/crm-server";
import { AdminCrm } from "@/components/admin-crm";

export const dynamic = "force-dynamic";
export const metadata = { title: { absolute: "CRM | Tecsecure" }, robots: { index: false, follow: false } };

const day = (value: unknown, end = false) => typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value) ? new Date(`${value}T${end ? "23:59:59" : "00:00:00"}+05:00`) : undefined;

/** CRM: today's queue, customer search and the request pipeline, each part as far as the person may see. */
export default async function AdminCrmPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const actor = await requireAdminPage();
  const params = await searchParams;
  const q = typeof params.q === "string" ? params.q.slice(0, 80) : "";
  const from = typeof params.from === "string" ? params.from : "";
  const to = typeof params.to === "string" ? params.to : "";
  const seeRequests = crmCan(actor, "REQUESTS");
  const [tiles, cards, customers] = await Promise.all([
    crmToday(actor),
    seeRequests ? crmPipeline({ q, from: day(from), to: day(to, true) }) : Promise.resolve([]),
    q && (seeRequests || crmCan(actor, "PRODUCTS")) ? crmSearch(q) : Promise.resolve([])
  ]);
  return <AdminCrm tiles={tiles} cards={cards} customers={customers} query={{ q, from, to }} canMove={seeRequests} />;
}
