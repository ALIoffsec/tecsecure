"use client";

import Link from "next/link";
import { useState } from "react";
import { UiIcon, type IconName } from "@/components/ui-icon";
import { formatDateTime, formatTime } from "@/lib/format";
import type { CrmPower } from "@/lib/crm-rules";
import type { CrmCard, CrmChoices, CrmDay } from "@/lib/crm-requests";
import type { CrmTile } from "@/lib/crm-server";
import { CreateDialog } from "./crm-create";
import { TaskRow } from "./crm-tasks";
import { CrmRow, CrmTabs, useCrmWords, useNow, useSend } from "./crm-shared";

const tileWords = {
  uz: { messages: "Javob kutayotgan xabarlar", requests: "Yangi arizalar", quotes: "Javob kutilayotgan takliflar", payments: "Tekshiriladigan to‘lovlar", receipts: "Tekshiriladigan cheklar", wallet: "Hamyon so‘rovlari", mineChats: "Menga biriktirilgan suhbatlar" },
  ru: { messages: "Сообщения без ответа", requests: "Новые заявки", quotes: "Предложения ждут ответа", payments: "Платежи на проверку", receipts: "Чеки на проверку", wallet: "Заявки кошелька", mineChats: "Назначенные мне диалоги" },
  en: { messages: "Messages waiting for a reply", requests: "New requests", quotes: "Quotes waiting for an answer", payments: "Payments to check", receipts: "Receipts to check", wallet: "Wallet requests", mineChats: "Conversations assigned to me" }
} as const;
const tileIcons: Record<CrmTile["key"], { icon: IconName; tone: string }> = {
  messages: { icon: "mail", tone: "blue" }, requests: { icon: "clipboard", tone: "teal" }, quotes: { icon: "receipt", tone: "violet" },
  payments: { icon: "creditCard", tone: "green" }, receipts: { icon: "check", tone: "orange" }, wallet: { icon: "wallet", tone: "gold" }, mineChats: { icon: "mail", tone: "violet" }
};

/** "At work" or "away": an away person is given no new requests. */
function Presence({ me, now }: { me: CrmDay["me"]; now: number }) {
  const { w } = useCrmWords();
  const { busy, error, run } = useSend();
  const [asking, setAsking] = useState(false);
  const set = async (present: boolean, until: string | null = null) => { if (await run("/api/admin/crm/presence", "PATCH", { present, until })) setAsking(false); };
  const day = 86_400_000, midnight = Math.floor((now + 18_000_000) / day) * day - 18_000_000;
  return <div className="crm-presence">
    <div><strong className={me.present ? "is-on" : undefined}>{me.present ? w.day.present : w.day.away}</strong><small>{me.present ? w.day.presentHint : me.awayUntil ? `${w.day.awayHint} ${w.day.until}: ${formatDateTime(me.awayUntil)}` : w.day.awayHint}</small></div>
    {me.present
      ? asking
        ? <div className="crm-inline" role="group" aria-label={w.day.awayFor}><span className="small muted">{w.day.awayFor}</span>
          <button type="button" className="button secondary small" disabled={busy} onClick={() => void set(false, new Date(midnight + day).toISOString())}>{w.day.awayToday}</button>
          <button type="button" className="button secondary small" disabled={busy} onClick={() => void set(false, new Date(midnight + 7 * day).toISOString())}>{w.day.awayWeek}</button>
          <button type="button" className="button secondary small" disabled={busy} onClick={() => void set(false)}>{w.day.awayOpen}</button>
          <button type="button" className="button ghost small" onClick={() => setAsking(false)}>{w.cancel}</button></div>
        : <button type="button" className="button secondary small" onClick={() => setAsking(true)}>{w.day.away}</button>
      : <button type="button" className="button small" disabled={busy} onClick={() => void set(true)}>{w.day.present}</button>}
    {error && <p className="form-error" role="alert">{error}</p>}
  </div>;
}

/** The working day: what to answer, call and visit now, then what slipped. */
export function AdminCrmDay({ day, tiles, customers, q, power, me, choices, now: server }: { day: CrmDay | null; tiles: CrmTile[]; customers: { id: string; name: string; email: string; phone: string | null }[]; q: string; power: CrmPower; me: string; choices: CrmChoices | null; now: string }) {
  const { locale, w } = useCrmWords();
  const now = useNow(server);
  const [creating, setCreating] = useState(false);
  const list = (title: string, cards: CrmCard[], count: number, filter: string, options: { empty?: string; due?: (card: CrmCard) => string | null } = {}) => cards.length || options.empty
    ? <section className="panel-card crm-panel" aria-label={title}>
      <h2 className="crm-heading">{title} <span className="crm-count">{count}</span></h2>
      {cards.length ? <ul className="crm-rows">{cards.map(card => <CrmRow key={card.id} card={card} now={now} me={me} canTake={power.take} due={options.due?.(card)} />)}</ul> : <p className="muted">{options.empty}</p>}
      {count > cards.length && <Link className="text-link small" href={`/admin/crm/requests?view=list&${filter}`}>{w.day.all}</Link>}
    </section> : null;
  const who = day?.team ? "" : "&who=mine";
  return <div className="container page-shell admin-crm">
    <CrmTabs active="day" power={power} />
    {day && <div className="crm-toolbar">
      {day.me.member ? <Presence me={day.me} now={now} /> : power.settings || power.role ? null : <p className="muted small">{w.day.noRole}</p>}
      <div className="crm-inline">
        {power.scope === "ALL" && <nav className="crm-switch" aria-label={w.tabs.day}>
          <Link href="/admin/crm" aria-current={day.team ? undefined : "true"}>{w.day.mine}</Link><Link href="/admin/crm?team=1" aria-current={day.team ? "true" : undefined}>{w.day.team}</Link>
        </nav>}
        {power.create && choices && <button type="button" className="button" onClick={() => setCreating(true)}><UiIcon name="plus" size={16} />{w.day.add}</button>}
      </div>
    </div>}
    {creating && choices && <CreateDialog choices={choices} money={power.money} onClose={() => setCreating(false)} />}

    {day && <>
      <div className="crm-columns">
        {power.scope !== "JOBS" && list(w.day.waiting, day.waiting, day.counts.waiting, `state=open${who}`, { empty: w.day.waitingEmpty, due: card => card.responseDueAt })}
        <section className="panel-card crm-panel" aria-label={w.day.tasks}>
          <h2 className="crm-heading">{w.day.tasks} <span className="crm-count">{day.counts.tasks}</span></h2>
          {day.tasks.length ? <ul className="crm-rows">{day.tasks.map(task => <TaskRow key={task.id} task={task} now={now} canAct request={task.request} showPerson={day.team} />)}</ul> : <p className="muted">{w.day.tasksEmpty}</p>}
        </section>
      </div>
      {day.visits.length > 0 && <section className="panel-card crm-panel" aria-label={w.day.visits}>
        <h2 className="crm-heading">{w.day.visits} <span className="crm-count">{day.visits.length}</span></h2>
        <ul className="crm-rows">{day.visits.map(card => <li key={card.id} className="crm-row">
          <Link className="crm-row-main" href={`/admin/crm/requests/${card.id}`}><strong>{card.visitAt && formatTime(card.visitAt)} · {card.name || w.noName}</strong><small>{[card.place, card.service, card.technician?.name].filter(Boolean).join(" · ")}</small></Link>
          <div className="crm-row-side"><a className="crm-call" href={`tel:${card.phone.replace(/[^\d+]/g, "")}`} aria-label={`${w.call}: ${card.name || card.phone}`}><UiIcon name="phone" size={16} /></a></div>
        </li>)}</ul>
      </section>}
      {(day.noTask.length > 0 || day.stuck.length > 0) && <div className="crm-columns">
        {list(w.day.noTask, day.noTask, day.counts.noTask, `attention=NO_TASK${who}`)}
        {list(w.day.stuck, day.stuck, day.counts.stuck, `attention=STUCK${who}`)}
      </div>}
    </>}

    <section aria-labelledby="crm-other">
      <h2 id="crm-other" className="crm-heading">{w.day.other}</h2>
      <ul className="crm-tiles">{tiles.map(tile => <li key={tile.key}><Link className="crm-tile" href={tile.href}>
        <span className={`cab-tone tone-${tileIcons[tile.key].tone}`} aria-hidden="true"><UiIcon name={tileIcons[tile.key].icon} size={16} /></span>
        <strong>{tile.count}</strong><span>{tileWords[locale][tile.key]}</span>
      </Link></li>)}</ul>
    </section>

    <section aria-labelledby="crm-find">
      <h2 id="crm-find" className="crm-heading">{w.day.search}</h2>
      <form className="crm-search" action="/admin/crm" method="get">
        <input className="input" name="q" defaultValue={q} placeholder={w.day.searchHint} aria-label={w.day.search} />
        <button className="button" type="submit">{w.day.find}</button>
        {q && <Link className="button secondary" href="/admin/crm">{w.list.clear}</Link>}
      </form>
      {q && (customers.length ? <ul className="cab-group">{customers.map(customer => <li key={customer.id}><Link className="cab-group-row" href={`/admin/crm/customers/${customer.id}`}>
        <span className="cab-setting-text"><strong>{customer.name}</strong><small>{[customer.phone, customer.email].filter(Boolean).join(" · ")}</small></span>
        <span className="cab-group-chevron" aria-hidden="true"><UiIcon name="chevronRight" size={16} /></span>
      </Link></li>)}</ul> : <p className="muted">{w.day.none}</p>)}
    </section>
  </div>;
}
