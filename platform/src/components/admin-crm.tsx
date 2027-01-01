"use client";

import { AdminCustomerDuplicates } from "@/components/admin-merge";
import Link from "next/link";
import { useSitePreferences } from "./site-preferences";
import { UiIcon } from "./ui-icon";
import { formatDate, formatDateTime } from "@/lib/format";
import { statusText } from "@/lib/status-labels";
import type { TimelineEntry } from "@/lib/crm";

const cardWords = {
  uz: { back: "CRM", since: "Mijoz", requests: "Arizalar", projects: "Loyihalar", orders: "Buyurtmalar", conversations: "Suhbatlar", wallet: "Hamyon", reply: "Javob yozish", quote: "Taklif yuborish", timeline: "Vaqt chizig‘i", empty: "Hozircha hech narsa yo‘q.", kinds: { request: "Ariza", status: "Holat", quote: "Taklif", invoice: "Hisob", payment: "To‘lov", order: "Buyurtma", message: "Xabar" } as Record<TimelineEntry["kind"], string> },
  ru: { back: "CRM", since: "Клиент с", requests: "Заявки", projects: "Проекты", orders: "Заказы", conversations: "Переписки", wallet: "Кошелёк", reply: "Ответить", quote: "Отправить предложение", timeline: "Хронология", empty: "Пока ничего нет.", kinds: { request: "Заявка", status: "Статус", quote: "Предложение", invoice: "Счёт", payment: "Платёж", order: "Заказ", message: "Сообщение" } as Record<TimelineEntry["kind"], string> },
  en: { back: "CRM", since: "Customer since", requests: "Requests", projects: "Projects", orders: "Orders", conversations: "Conversations", wallet: "Wallet", reply: "Reply", quote: "Send a quote", timeline: "Timeline", empty: "Nothing yet.", kinds: { request: "Request", status: "Status", quote: "Quote", invoice: "Invoice", payment: "Payment", order: "Order", message: "Message" } as Record<TimelineEntry["kind"], string> }
} as const;

type CustomerCard = { customer: { id: string; name: string; email: string; phone: string | null; createdAt: string; rewardPoints: number }; counts: Record<"requests" | "projects" | "orders" | "conversations" | "wallet", number>; latestConversation: string | null; latestRequest: string | null; timeline: TimelineEntry[] };

/** One customer: details, counts, quick actions and every event in time order. */
export function AdminCrmCustomer({ data, canMerge = false }: { data: CustomerCard; canMerge?: boolean }) {
  const { locale } = useSitePreferences();
  const w = cardWords[locale];
  const label = (entry: TimelineEntry) => entry.kind === "request" || entry.kind === "status" ? statusText("request", entry.detail ?? "", locale) : entry.detail;
  return <div className="container page-shell admin-crm">
    <p><Link className="text-link" href="/admin/crm">← {w.back}</Link></p>
    <header className="cab-id-card crm-customer-head">
      <h1 className="page-title">{data.customer.name}</h1>
      <p className="muted">{[data.customer.phone, data.customer.email].filter(Boolean).join(" · ")} · {w.since} {formatDate(data.customer.createdAt)}</p>
      <div className="journey-actions">
        {data.latestConversation && <Link className="button" href={`/admin/inbox/${data.latestConversation}`}>{w.reply}</Link>}
        {data.latestRequest && <Link className="button secondary" href="/admin?section=projects">{w.quote}</Link>}
      </div>
    </header>
    <ul className="crm-tiles">{(["requests", "projects", "orders", "conversations", "wallet"] as const).map(key => <li key={key}><div className="crm-tile"><strong>{data.counts[key]}</strong><span>{w[key]}</span></div></li>)}</ul>
    <section className="cab-settings-section" aria-labelledby="crm-timeline">
      <h2 id="crm-timeline">{w.timeline}</h2>
      {data.timeline.length === 0 ? <p className="muted">{w.empty}</p> : <ol className="cab-group crm-timeline">{data.timeline.map((entry, index) => <li key={`${entry.at}-${index}`}>
        {entry.href ? <Link className="cab-group-row" href={entry.href}>
          <span className="cab-setting-text"><strong>{w.kinds[entry.kind]} · {entry.title}</strong><small>{label(entry)} · {formatDateTime(entry.at)}</small></span>
          <span className="cab-group-chevron" aria-hidden="true"><UiIcon name="chevronRight" size={16} /></span>
        </Link> : <div className="cab-group-row is-static"><span className="cab-setting-text"><strong>{w.kinds[entry.kind]} · {entry.title}</strong><small>{label(entry)} · {formatDateTime(entry.at)}</small></span></div>}
      </li>)}</ol>}
    </section>
    {canMerge && <AdminCustomerDuplicates customerId={data.customer.id} />}
  </div>;
}
