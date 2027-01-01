"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { UiIcon } from "@/components/ui-icon";
import { PIPELINE, moveTarget, shortReference, stageOf, type PipelineStage } from "@/lib/crm";
import type { CrmPower } from "@/lib/crm-rules";
import type { CrmCard, CrmChoices, CrmFilter } from "@/lib/crm-requests";
import { formatDate } from "@/lib/format";
import { statusText } from "@/lib/status-labels";
import { CreateDialog } from "./crm-create";
import { CrmTabs, LostDialog, Marks, Person, TakeButton, dueText, lossStatus, send, sumText, useCrmWords, useNow } from "./crm-shared";

const PAGE = 50;
const address = (filter: CrmFilter, change: Partial<CrmFilter>) => {
  const next = { ...filter, page: 1, ...change };
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(next)) if (value && !(key === "view" && value === "board") && !(key === "state" && value === "open") && !(key === "page" && value === 1)) params.set(key, String(value));
  const query = params.toString();
  return `/admin/crm/requests${query ? `?${query}` : ""}`;
};

/** Every request within reach, as the stages board or a list, with filters kept in the address. */
export function AdminCrmRequests({ cards, total, filter, power, me, choices, now: server }: { cards: CrmCard[]; total: number; filter: CrmFilter; power: CrmPower; me: string; choices: CrmChoices; now: string }) {
  const { locale, w } = useCrmWords();
  const l = w.list;
  const router = useRouter();
  const now = useNow(server);
  const [board, setBoard] = useState(cards);
  const [error, setError] = useState("");
  const [creating, setCreating] = useState(false);
  const [losing, setLosing] = useState<{ id: string; to: "REJECTED" | "CANCELLED" } | null>(null);
  const [over, setOver] = useState<PipelineStage | null>(null);
  const drag = useRef<string | null>(null);
  useEffect(() => setBoard(cards), [cards]);

  const mayMove = (card: CrmCard) => power.scope !== "OWN" || card.assignee !== null;
  const target = (card: CrmCard, stage: PipelineStage) => { const to = moveTarget(card.status, stage); return to && power.statuses.includes(to) && mayMove(card) ? to : null; };
  async function move(card: CrmCard, stage: PipelineStage) {
    if (stageOf(card.status) === stage) return;
    const to = target(card, stage);
    if (!to) { setError(l.jump); return; }
    setError("");
    setBoard(current => current.map(item => item.id === card.id ? { ...item, status: to } : item));
    const result = await send(`/api/requests/${card.id}`, "PATCH", { status: to }, locale);
    if (result.error) { setBoard(cards); setError(result.error); return; }
    router.refresh();
  }
  const change = (next: Partial<CrmFilter>) => router.push(address(filter, next));
  const filtered = Boolean(filter.q || filter.who || filter.service || filter.attention || filter.state !== "open");

  return <div className="container page-shell admin-crm">
    <CrmTabs active="requests" power={power} />
    <div className="crm-toolbar">
      <nav className="crm-switch" aria-label={w.tabs.requests}>
        <Link href={address(filter, { view: "board", state: "open" })} aria-current={filter.view === "board" ? "true" : undefined}>{l.board}</Link>
        <Link href={address(filter, { view: "list" })} aria-current={filter.view === "list" ? "true" : undefined}>{l.list}</Link>
      </nav>
      {power.create && <button type="button" className="button" onClick={() => setCreating(true)}><UiIcon name="plus" size={16} />{w.day.add}</button>}
    </div>
    <form className="crm-filters" role="search" aria-label={l.filters} onSubmit={event => { event.preventDefault(); change({ q: String(new FormData(event.currentTarget).get("q") ?? "").trim() }); }}>
      <input key={filter.q} className="input" type="search" name="q" defaultValue={filter.q} placeholder={l.search} aria-label={l.search} />
      <select aria-label={l.who} value={filter.who} onChange={event => change({ who: event.target.value })}>
        <option value="">{l.who}: {l.anyone}</option><option value="mine">{l.mine}</option>{power.scope !== "JOBS" && <option value="free">{l.free}</option>}
        {power.scope === "ALL" && choices.people.map(person => <option key={person.id} value={person.id}>{person.name}</option>)}
      </select>
      <select aria-label={l.service} value={filter.service} onChange={event => change({ service: event.target.value })}><option value="">{l.anyService}</option>{choices.services.map(service => <option key={service.id} value={service.id}>{service.name}</option>)}</select>
      {filter.view === "list" && <select aria-label={l.state} value={filter.state} onChange={event => change({ state: event.target.value as CrmFilter["state"] })}>{(["open", "won", "lost", "all"] as const).map(state => <option key={state} value={state}>{l.states[state]}</option>)}</select>}
      <button type="submit" className="button secondary">{w.day.find}</button>
      {filtered && <Link className="button ghost" href={address({ ...filter, q: "", who: "", service: "", attention: "", state: "open" }, {})}>{l.clear}</Link>}
    </form>
    <div className="crm-kinds" role="group" aria-label={l.filters}>{(["LATE", "TASK_LATE", "NO_TASK", "STUCK"] as const).map(kind => <button key={kind} type="button" className={`shop-chip ${filter.attention === kind ? "is-active" : ""}`} aria-pressed={filter.attention === kind} onClick={() => change({ attention: filter.attention === kind ? "" : kind })}>{w.attention[kind]}</button>)}</div>
    {error && <p className="notice error" role="alert">{error}</p>}
    {creating && <CreateDialog choices={choices} money={power.money} onClose={() => setCreating(false)} />}
    {losing && <LostDialog {...losing} onClose={() => setLosing(null)} onDone={() => setLosing(null)} />}

    {filter.view === "board" ? <>
      {total > cards.length && <p className="small muted">{cards.length} / {total} {l.shown}</p>}
      <div className="crm-board-scroll" tabIndex={0} aria-label={l.board}><div className="crm-board">{PIPELINE.map(stage => {
        const column = board.filter(card => stageOf(card.status) === stage);
        const sum = column.reduce((all, card) => all + (card.amountSom ?? 0), 0);
        return <section key={stage} className={`crm-column ${over === stage ? "is-over" : ""}`} aria-label={w.stages[stage]}
          onDragOver={event => { event.preventDefault(); if (over !== stage) setOver(stage); }} onDragLeave={event => { if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setOver(null); }}
          onDrop={() => { const card = board.find(item => item.id === drag.current); drag.current = null; setOver(null); if (card) void move(card, stage); }}>
          <h3>{w.stages[stage]} <span className="crm-count">{column.length}</span></h3>
          {sum > 0 && <p className="crm-sum">{sumText(sum, w)}</p>}
          {column.length === 0 && <p className="small muted">{l.empty}</p>}
          {column.map(card => {
            const moves = PIPELINE.filter(next => target(card, next)), lost = mayMove(card) ? lossStatus(card.status, power) : null;
            const due = card.status === "NEW" && !card.firstResponseAt ? card.responseDueAt : card.nextTask?.dueAt ?? null, left = due && stage !== "done" ? dueText(due, now, w) : null;
            return <article key={card.id} className="crm-card" draggable={moves.length > 0} onDragStart={() => { drag.current = card.id; }} onDragEnd={() => { drag.current = null; setOver(null); }}>
              <Link className="crm-card-link" href={`/admin/crm/requests/${card.id}`}><b>{card.name || w.noName}</b><small>{[card.service, card.place].filter(Boolean).join(" · ") || shortReference(card.reference)}</small></Link>
              {card.amountSom ? <span className="crm-sum">{sumText(card.amountSom, w)}</span> : null}
              <Marks card={card} />
              {left && <span className={`crm-due ${left.late ? "is-late" : ""}`}>{card.nextTask ? `${card.nextTask.title}: ` : ""}{left.text}</span>}
              <div className="crm-card-actions">
                {card.assignee ? <Person person={card.assignee} empty={w.nobody} /> : power.take && stage !== "done" ? <TakeButton id={card.id} me={me} /> : <Person person={null} empty={w.nobody} />}
                {(moves.length > 0 || lost) && <select aria-label={`${l.move}: ${card.name || card.reference}`} value="" onChange={event => { const next = event.target.value; if (next === "lost" && lost) setLosing({ id: card.id, to: lost }); else if (next) void move(card, next as PipelineStage); }}>
                  <option value="">{l.move}…</option>{moves.map(next => <option key={next} value={next}>{w.stages[next]}</option>)}{lost && <option value="lost">{l.lose}</option>}
                </select>}
              </div>
            </article>;
          })}
        </section>;
      })}</div></div>
    </> : <section className="panel-card crm-panel" aria-label={l.list}>
      <p className="small muted">{total} {l.found}</p>
      {cards.length === 0 ? <p className="muted">{l.none}</p> : <div className="crm-table-scroll" tabIndex={0} aria-label={l.list}><table className="crm-table">
        <thead><tr><th>{w.create.name}</th><th>{w.one.stage}</th><th>{l.service}</th><th>{w.one.responsible}</th>{power.money && <th className="is-number">{w.one.money}</th>}<th>{w.one.next}</th></tr></thead>
        <tbody>{cards.map(card => { const stage = stageOf(card.status), exact = statusText("request", card.status, locale); return <tr key={card.id}>
          <td><Link className="text-link" href={`/admin/crm/requests/${card.id}`}>{card.name || w.noName}</Link><small>{card.phone} · {formatDate(card.createdAt)}</small></td>
          <td>{stage ? <>{w.stages[stage]}{exact !== w.stages[stage] && <small>{exact}</small>}</> : exact}{card.lostReason && <small>{w.lost[card.lostReason as keyof typeof w.lost] ?? card.lostReason}</small>}<Marks card={card} /></td>
          <td>{card.service ?? "—"}{card.place && <small>{card.place}</small>}</td>
          <td><Person person={card.assignee} empty={w.nobody} /></td>
          {power.money && <td className="is-number">{card.amountSom ? sumText(card.amountSom, w) : "—"}</td>}
          <td>{card.nextTask ? <>{card.nextTask.title}<small>{dueText(card.nextTask.dueAt, now, w).text}</small></> : "—"}</td>
        </tr>; })}</tbody>
      </table></div>}
      {total > PAGE && <nav className="crm-inline" aria-label={l.list}>
        {filter.page > 1 && <Link className="button secondary small" href={address(filter, { page: filter.page - 1 })}>{l.prev}</Link>}
        <span className="small muted">{filter.page} / {Math.ceil(total / PAGE)}</span>
        {filter.page * PAGE < total && <Link className="button secondary small" href={address(filter, { page: filter.page + 1 })}>{l.next}</Link>}
      </nav>}
    </section>}
  </div>;
}
