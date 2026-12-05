"use client";

import { AdminCustomerDuplicates } from "@/components/admin-merge";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { useSitePreferences } from "./site-preferences";
import { UiIcon, type IconName } from "./ui-icon";
import { formatDate, formatDateTime } from "@/lib/format";
import { statusText } from "@/lib/status-labels";
import { PIPELINE, moveTarget, stageOf, type PipelineStage, type TimelineEntry, shortReference } from "@/lib/crm";
import type { CrmTile, PipelineCard } from "@/lib/crm-server";
import type { RequestStatus } from "@prisma/client";

const words = {
  uz: {
    title: "CRM", today: "Bugun", tiles: { messages: "Javob kutayotgan xabarlar", requests: "Yangi arizalar", quotes: "Javob kutilayotgan takliflar", payments: "Tekshiriladigan to‘lovlar", receipts: "Tekshiriladigan cheklar", wallet: "Hamyon so‘rovlari", mineChats: "Menga biriktirilgan suhbatlar", mineRequests: "Menga biriktirilgan arizalar" } as Record<CrmTile["key"], string>,
    search: "Mijoz, raqam, telefon yoki pochta", find: "Qidirish", from: "Sanadan", to: "Sanagacha", clear: "Tozalash", customers: "Mijozlar", none: "Topilmadi.",
    pipeline: "Voronka", stages: { new: "Ariza", review: "Ko‘rib chiqilmoqda", quoted: "Taklif yuborildi", accepted: "Qabul qilindi", working: "Ish bajarilmoqda", done: "Yakunlandi" } as Record<PipelineStage, string>,
    empty: "Bo‘sh", move: "Ko‘chirish", notAllowed: "Bu bosqichga to‘g‘ridan-to‘g‘ri o‘tib bo‘lmaydi.", failed: "Holatni o‘zgartirib bo‘lmadi.", card: "Mijoz kartasi", noAccount: "hisobsiz"
  },
  ru: {
    title: "CRM", today: "Сегодня", tiles: { messages: "Сообщения без ответа", requests: "Новые заявки", quotes: "Предложения ждут ответа", payments: "Платежи на проверку", receipts: "Чеки на проверку", wallet: "Заявки кошелька", mineChats: "Назначенные мне диалоги", mineRequests: "Назначенные мне заявки" } as Record<CrmTile["key"], string>,
    search: "Клиент, номер, телефон или почта", find: "Найти", from: "С даты", to: "По дату", clear: "Сбросить", customers: "Клиенты", none: "Ничего не найдено.",
    pipeline: "Воронка", stages: { new: "Заявка", review: "На рассмотрении", quoted: "Предложение отправлено", accepted: "Принято", working: "В работе", done: "Завершено" } as Record<PipelineStage, string>,
    empty: "Пусто", move: "Перенести", notAllowed: "На этот этап нельзя перейти напрямую.", failed: "Не удалось изменить статус.", card: "Карточка клиента", noAccount: "без аккаунта"
  },
  en: {
    title: "CRM", today: "Today", tiles: { messages: "Messages waiting for a reply", requests: "New requests", quotes: "Quotes waiting for an answer", payments: "Payments to check", receipts: "Receipts to check", wallet: "Wallet requests", mineChats: "Conversations assigned to me", mineRequests: "Requests assigned to me" } as Record<CrmTile["key"], string>,
    search: "Customer, number, phone or email", find: "Search", from: "From", to: "To", clear: "Clear", customers: "Customers", none: "Nothing found.",
    pipeline: "Pipeline", stages: { new: "Request", review: "Under review", quoted: "Quote sent", accepted: "Accepted", working: "In progress", done: "Done" } as Record<PipelineStage, string>,
    empty: "Empty", move: "Move", notAllowed: "A card cannot jump to this stage.", failed: "Could not change the status.", card: "Customer card", noAccount: "no account"
  }
} as const;

const tileIcons: Record<CrmTile["key"], { icon: IconName; tone: string }> = {
  messages: { icon: "mail", tone: "blue" }, requests: { icon: "clipboard", tone: "teal" }, quotes: { icon: "receipt", tone: "violet" },
  payments: { icon: "creditCard", tone: "green" }, receipts: { icon: "check", tone: "orange" }, wallet: { icon: "wallet", tone: "gold" }, mineChats: { icon: "mail", tone: "violet" }, mineRequests: { icon: "clipboard", tone: "violet" }
};

/**
 * The CRM home: what waits today, customer search, and the request pipeline. A card moves by dragging or
 * with its own "move" menu (keyboard and phone); every move goes through the request route and its rules.
 */
export function AdminCrm({ tiles, cards, customers, query, canMove }: { tiles: CrmTile[]; cards: PipelineCard[]; customers: { id: string; name: string; email: string; phone: string | null }[]; query: { q: string; from: string; to: string }; canMove: boolean }) {
  const { locale } = useSitePreferences();
  const w = words[locale];
  const router = useRouter();
  const [board, setBoard] = useState(cards);
  const [error, setError] = useState("");
  const drag = useRef<string | null>(null);

  async function move(card: PipelineCard, stage: PipelineStage) {
    const target = moveTarget(card.status as RequestStatus, stage);
    if (!target) { if (stageOf(card.status as RequestStatus) !== stage) setError(w.notAllowed); return; }
    setError("");
    const before = board;
    setBoard(current => current.map(item => item.id === card.id ? { ...item, status: target } : item));
    const response = await fetch(`/api/requests/${card.id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ status: target }) }).catch(() => null);
    const data = await response?.json().catch(() => null);
    if (!response?.ok) { setBoard(before); setError(data?.error ?? w.failed); return; }
    router.refresh();
  }

  return <div className="container page-shell admin-crm">

    <section aria-labelledby="crm-today">
      <h2 id="crm-today" className="crm-heading">{w.today}</h2>
      <ul className="crm-tiles">{tiles.map(tile => <li key={tile.key}><Link className="crm-tile" href={tile.href}>
        <span className={`cab-tone tone-${tileIcons[tile.key].tone}`} aria-hidden="true"><UiIcon name={tileIcons[tile.key].icon} size={16} /></span>
        <strong>{tile.count}</strong><span>{w.tiles[tile.key]}</span>
      </Link></li>)}</ul>
    </section>

    <form className="crm-search" action="/admin/crm" method="get">
      <input className="input" name="q" defaultValue={query.q} placeholder={w.search} aria-label={w.search} />
      <label className="field"><span>{w.from}</span><input type="date" name="from" defaultValue={query.from} /></label>
      <label className="field"><span>{w.to}</span><input type="date" name="to" defaultValue={query.to} /></label>
      <button className="button" type="submit">{w.find}</button>
      {(query.q || query.from || query.to) && <Link className="button secondary" href="/admin/crm">{w.clear}</Link>}
    </form>

    {query.q && <section aria-labelledby="crm-customers">
      <h2 id="crm-customers" className="crm-heading">{w.customers}</h2>
      {customers.length ? <ul className="cab-group">{customers.map(customer => <li key={customer.id}><Link className="cab-group-row" href={`/admin/crm/customers/${customer.id}`}>
        <span className="cab-setting-text"><strong>{customer.name}</strong><small>{[customer.phone, customer.email].filter(Boolean).join(" · ")}</small></span>
        <span className="cab-group-chevron" aria-hidden="true"><UiIcon name="chevronRight" size={16} /></span>
      </Link></li>)}</ul> : <p className="muted">{w.none}</p>}
    </section>}

    {cards.length > 0 || canMove ? <section aria-labelledby="crm-pipeline">
      <h2 id="crm-pipeline" className="crm-heading">{w.pipeline}</h2>
      {error && <p className="notice error" role="alert">{error}</p>}
      <div className="crm-board-scroll" tabIndex={0} aria-label={w.pipeline}><div className="crm-board">{PIPELINE.map(stage => {
        const column = board.filter(card => stageOf(card.status as RequestStatus) === stage);
        return <section key={stage} className="crm-column" aria-label={w.stages[stage]} onDragOver={event => { if (canMove) event.preventDefault(); }}
          onDrop={() => { const card = board.find(item => item.id === drag.current); drag.current = null; if (card && canMove) void move(card, stage); }}>
          <h3>{w.stages[stage]} <span className="crm-count">{column.length}</span></h3>
          {column.length === 0 && <p className="small muted">{w.empty}</p>}
          {column.map(card => <article key={card.id} className="crm-card" draggable={canMove} onDragStart={() => { drag.current = card.id; }}>
            <strong title={card.reference}>{shortReference(card.reference)}</strong>
            <span>{card.name}</span>
            <small className="muted">{card.service ?? ""}{card.service ? " · " : ""}{statusText("request", card.status, locale)} · {formatDate(card.createdAt)}</small>
            <div className="crm-card-actions">
              {card.customerId ? <Link className="text-link small" href={`/admin/crm/customers/${card.customerId}`}>{w.card}</Link> : <span className="small muted">{w.noAccount}</span>}
              {canMove && <select aria-label={`${w.move}: ${card.reference}`} value="" onChange={event => { const next = event.target.value as PipelineStage; if (next) void move(card, next); }}>
                <option value="">{w.move}…</option>
                {PIPELINE.filter(next => moveTarget(card.status as RequestStatus, next)).map(next => <option key={next} value={next}>{w.stages[next]}</option>)}
              </select>}
            </div>
          </article>)}
        </section>;
      })}</div></div>
    </section> : null}
  </div>;
}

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
