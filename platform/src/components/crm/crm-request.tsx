"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";
import { UiIcon } from "@/components/ui-icon";
import { OpenProjectButton } from "@/components/admin-project-tools";
import { ServiceOrderPanel } from "@/components/service-order-panel";
import { RequestNotes } from "@/components/staff-work-tools";
import { PIPELINE, shortReference, stageOf } from "@/lib/crm";
import { CLOSED, CRM_SOURCES, canSeeRequest, crmPower, type CrmPower } from "@/lib/crm-rules";
import type { CrmChoices, CrmRequestView } from "@/lib/crm-requests";
import { canTransitionRequest } from "@/lib/request-status";
import { statusText } from "@/lib/status-labels";
import { formatDateTime, formatMinor, formatNumber } from "@/lib/format";
import { TaskForm, TaskRow } from "./crm-tasks";
import { CrmTabs, LostDialog, Marks, Person, TakeButton, dueText, fromField, lossStatus, readSum, sumText, toField, useCrmWords, useNow, useSend } from "./crm-shared";

/** One request with everything needed to work on it: contacts, the next step, its stage, people, money, notes and history. */
export function AdminCrmRequest({ data, power, me, choices, canProject, canPay, now: server }: { data: CrmRequestView; power: CrmPower; me: string; choices: CrmChoices; canProject: boolean; canPay: boolean; now: string }) {
  const { locale, w } = useCrmWords();
  const o = w.one, { card } = data;
  const now = useNow(server);
  const { busy, error, setError, run } = useSend();
  const [losing, setLosing] = useState(false);
  const [note, setNote] = useState("");
  const [status, setStatus] = useState("");
  const [visit, setVisit] = useState(card.visitAt ? toField(Date.parse(card.visitAt)) : "");
  const [sum, setSum] = useState(card.amountSom ? formatNumber(card.amountSom, 0) : "");

  const closed = CLOSED.includes(card.status), stage = stageOf(card.status);
  const mine = card.assignee?.id === me;
  // The same limits the server checks: a manager edits their own, a technician only reports the work.
  const canEdit = power.scope === "ALL" || (power.scope === "OWN" && mine);
  const canWork = canEdit || (power.scope === "JOBS" && card.technician?.id === me) || (power.scope === "OWN" && card.assignee !== null);
  const next = canWork ? power.statuses.filter(to => to !== "REJECTED" && to !== "CANCELLED" && canTransitionRequest(card.status, to, false)) : [];
  const loss = canWork ? lossStatus(card.status, power) : null;
  const chosen = next.find(to => to === status) ?? next[0];
  const openTasks = data.tasks.filter(task => !task.doneAt), doneTasks = data.tasks.filter(task => task.doneAt);
  const requestUrl = `/api/admin/crm/requests/${card.id}`;
  const facts: [string, string | null][] = [[o.org, data.organization], [o.address, [data.city, data.location].filter(Boolean).join(", ") || null], [o.budget, data.budget], [o.contact, data.contactTime]];
  const order = data.serviceOrder;
  // A step can only be given to someone who can open this request.
  const taskPeople = choices.people.filter(person => person.id === me || (power.scope !== "JOBS" && canSeeRequest(crmPower({ role: "STAFF", permissions: ["REQUESTS"] }, person.role), person.id, { assigneeId: card.assignee?.id ?? null, technicianId: card.technician?.id ?? null })));

  async function changeStatus(event: FormEvent) {
    event.preventDefault();
    if (chosen && await run(`/api/requests/${card.id}`, "PATCH", { status: chosen, ...(note.trim() ? { note: note.trim() } : {}) })) { setNote(""); setStatus(""); }
  }
  async function saveSum(event: FormEvent) {
    event.preventDefault();
    const amountSom = readSum(sum);
    if (amountSom === undefined) { setError(o.badAmount); return; }
    await run(requestUrl, "PATCH", { amountSom });
  }

  return <div className="container page-shell admin-crm">
    <CrmTabs active="requests" power={power} />
    <p className="crm-back"><Link className="text-link" href="/admin/crm/requests">← {o.back}</Link></p>

    <header className="panel-card crm-request-head">
      <div>
        <h1>{card.name || w.noName}</h1>
        <p className="muted"><span title={card.reference}>{shortReference(card.reference)}</span> · {card.service ?? "—"} · {formatDateTime(card.createdAt)}</p>
        <Marks card={card} />
      </div>
      <div className="crm-inline">
        <a className="button" href={`tel:${card.phone.replace(/[^\d+]/g, "")}`}><UiIcon name="phone" size={16} />{card.phone}</a>
        {data.conversationId && <Link className="button secondary" href={`/admin/inbox/${data.conversationId}`}><UiIcon name="mail" size={16} />{o.chat}</Link>}
      </div>
      <ol className="crm-steps" aria-label={o.stage}>{PIPELINE.map((item, index) => {
        const at = stage ? PIPELINE.indexOf(stage) : -1;
        return <li key={item} className={index < at ? "is-past" : index === at ? "is-now" : undefined} aria-current={index === at ? "step" : undefined}>{w.stages[item]}</li>;
      })}</ol>
      {card.lostReason && <p className="notice">{o.closedLost}. {o.reason}: {w.lost[card.lostReason as keyof typeof w.lost] ?? card.lostReason}</p>}
      {!card.assignee && power.take && !closed && <div className="notice crm-take"><span>{o.taken}</span><TakeButton id={card.id} me={me} small={false} /></div>}
    </header>
    {error && <p className="notice error" role="alert">{error}</p>}
    {losing && loss && <LostDialog id={card.id} to={loss} onClose={() => setLosing(false)} onDone={() => setLosing(false)} />}

    <div className="crm-request-grid">
      <div className="crm-request-main">
        {!closed && <section className="panel-card crm-panel" aria-labelledby="crm-next">
          <h2 id="crm-next" className="crm-heading">{o.next}</h2>
          {openTasks.length ? <ul className="crm-rows">{openTasks.map(task => <TaskRow key={task.id} task={task} now={now} canAct={power.assign || mine || task.assigneeId === me} />)}</ul> : <p className="muted small">{o.nextHint}</p>}
          {canWork && <details className="crm-more" open={openTasks.length === 0}><summary>{o.plan}</summary><TaskForm requestId={card.id} people={taskPeople} me={me} now={now} /></details>}
        </section>}
        <section className="panel-card crm-panel" aria-labelledby="crm-about">
          <h2 id="crm-about" className="crm-heading">{o.about}</h2>
          <p className="crm-description">{data.description}</p>
          <dl className="crm-facts">{facts.filter(([, value]) => value).map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>
          {order?.latitude != null && order.longitude != null && <a className="text-link small" href={`https://yandex.uz/maps/?pt=${order.longitude},${order.latitude}&z=16&l=map`} target="_blank" rel="noreferrer">{o.map}</a>}
          {order && power.money && <ServiceOrderPanel order={order} canManage={canPay} />}
        </section>
        <section className="panel-card crm-panel"><RequestNotes requestId={card.id} /></section>
        <section className="panel-card crm-panel" aria-labelledby="crm-history">
          <h2 id="crm-history" className="crm-heading">{o.history}</h2>
          <ol className="crm-history">{data.history.map(item => <li key={item.id}><strong>{item.from && item.from !== item.to ? `${statusText("request", item.from, locale)} → ` : ""}{statusText("request", item.to, locale)}</strong><small>{item.byCustomer ? o.client : item.actor ?? o.system} · {formatDateTime(item.at)}</small>{item.note && <p>{item.note}</p>}</li>)}</ol>
          {doneTasks.length > 0 && <details className="crm-more"><summary>{o.doneTasks} · {doneTasks.length}</summary><ol className="crm-history">{doneTasks.map(task => <li key={task.id}><strong>{task.title}</strong><small>{[task.assignee, task.doneAt && formatDateTime(task.doneAt)].filter(Boolean).join(" · ")}</small>{task.result && <p>{task.result}</p>}</li>)}</ol></details>}
        </section>
      </div>

      <div className="crm-request-side">
        {!closed && (next.length > 0 || loss) && <section className="panel-card crm-panel" aria-labelledby="crm-status">
          <h2 id="crm-status" className="crm-heading">{o.status}: {statusText("request", card.status, locale)}</h2>
          {next.length > 0 && <form className="form" onSubmit={changeStatus}>
            <label className="field"><span>{o.change}</span><select value={chosen} onChange={event => setStatus(event.target.value)}>{next.map(to => <option key={to} value={to}>{statusText("request", to, locale)}</option>)}</select></label>
            <label className="field"><span>{o.note}</span><textarea rows={2} maxLength={1000} value={note} onChange={event => setNote(event.target.value)} /></label>
            <button type="submit" className="button" disabled={busy}>{o.change}</button>
          </form>}
          {loss && <button type="button" className="button danger small" onClick={() => setLosing(true)}>{w.list.lose}</button>}
        </section>}

        <section className="panel-card crm-panel" aria-labelledby="crm-people">
          <h2 id="crm-people" className="crm-heading">{o.team}</h2>
          {power.assign ? <label className="field"><span>{o.responsible}</span><select value={card.assignee?.id ?? ""} disabled={busy} onChange={event => void run(`/api/admin/requests/${card.id}/assign`, "PATCH", { assigneeId: event.target.value || null })}>
            <option value="">{w.nobody}</option>
            {card.assignee && !choices.people.some(person => person.id === card.assignee?.id) && <option value={card.assignee.id}>{card.assignee.name}</option>}
            {choices.people.map(person => <option key={person.id} value={person.id}>{person.name}{person.role ? ` · ${w.roles[person.role as keyof typeof w.roles] ?? person.role}` : ""}{person.present ? "" : ` (${w.team.awayNow})`}</option>)}
          </select></label> : <div className="crm-fact"><span>{o.responsible}</span><Person person={card.assignee} empty={w.nobody} /></div>}
          {!power.assign && power.take && mine && !closed && <button type="button" className="button secondary small" disabled={busy} onClick={() => void run(`/api/admin/requests/${card.id}/assign`, "PATCH", { assigneeId: null })}>{o.giveBack}</button>}
          {canEdit ? <label className="field"><span>{o.technician}</span><select value={card.technician?.id ?? ""} disabled={busy || closed} onChange={event => void run(requestUrl, "PATCH", { technicianId: event.target.value || null })}>
            <option value="">{o.noTechnician}</option>
            {card.technician && !choices.people.some(person => person.id === card.technician?.id) && <option value={card.technician.id}>{card.technician.name}</option>}
            {[...choices.people].sort((a, b) => Number(b.role === "TECHNICIAN") - Number(a.role === "TECHNICIAN")).map(person => <option key={person.id} value={person.id}>{person.name}{person.role ? ` · ${w.roles[person.role as keyof typeof w.roles] ?? person.role}` : ""}</option>)}
          </select></label> : <div className="crm-fact"><span>{o.technician}</span><Person person={card.technician} empty={o.noTechnician} /></div>}
          {canEdit && !closed ? <form className="crm-plan-row" onSubmit={event => { event.preventDefault(); void run(requestUrl, "PATCH", { visitAt: fromField(visit) }); }}>
            <label className="field"><span>{o.visit}</span><input type="datetime-local" value={visit} onChange={event => setVisit(event.target.value)} /></label><button type="submit" className="button secondary" disabled={busy}>{o.setVisit}</button>
          </form> : card.visitAt && <div className="crm-fact"><span>{o.visit}</span><b>{formatDateTime(card.visitAt)}</b></div>}
          {(card.firstResponseAt || card.responseDueAt) && <div className="crm-fact"><span>{o.firstReply}</span><b className={!card.firstResponseAt && card.responseDueAt && Date.parse(card.responseDueAt) < now ? "crm-due is-late" : undefined}>{card.firstResponseAt ? `${o.answered}: ${formatDateTime(card.firstResponseAt)}` : card.responseDueAt ? `${o.due}: ${dueText(card.responseDueAt, now, w).text}` : ""}</b></div>}
          {data.passes > 0 && <p className="small muted">{data.passes} {o.passes}</p>}
        </section>

        {power.money && <section className="panel-card crm-panel" aria-labelledby="crm-money">
          <h2 id="crm-money" className="crm-heading">{o.money}</h2>
          {canEdit ? <form className="crm-plan-row" onSubmit={saveSum}><label className="field"><span>{o.amount}</span><input inputMode="numeric" maxLength={16} value={sum} onChange={event => setSum(event.target.value)} /></label><button type="submit" className="button secondary" disabled={busy}>{w.save}</button></form> : card.amountSom ? <b>{sumText(card.amountSom, w)}</b> : <p className="muted">—</p>}
          {data.quote && <div className="crm-fact"><span>{o.quote} {data.quote.number}</span><b>{formatMinor(data.quote.totalMinor, data.quote.currency, locale)}</b></div>}
          {canProject && (data.project ? <div className="crm-fact"><span>{o.project} {data.project.reference}</span><Link className="text-link small" href="/admin?section=projects">{o.toQuotes}</Link></div> : !closed && <OpenProjectButton requestId={card.id} project={null} guest={!data.customer} />)}
        </section>}

        <section className="panel-card crm-panel" aria-labelledby="crm-client">
          <h2 id="crm-client" className="crm-heading">{o.client}</h2>
          {data.customer ? <Link className="text-link" href={`/admin/crm/customers/${data.customer.id}`}>{o.customer}: {data.customer.name}</Link> : <p className="muted small">{o.guest}</p>}
          {data.email && <p className="small">{data.email}</p>}
          {data.earlier > 0 && <p className="small">{data.earlier} {o.earlier}</p>}
          {canEdit ? <>
            <label className="field"><span>{o.source}</span><select value={card.source} disabled={busy} onChange={event => void run(requestUrl, "PATCH", { source: event.target.value })}>{CRM_SOURCES.map(source => <option key={source} value={source}>{w.sources[source]}</option>)}</select></label>
            {!closed && <label className="crm-check"><input type="checkbox" checked={card.high} disabled={busy} onChange={event => void run(requestUrl, "PATCH", { high: event.target.checked })} /><span>{o.priority}</span></label>}
          </> : <div className="crm-fact"><span>{o.source}</span><b>{w.sources[card.source as keyof typeof w.sources] ?? card.source}</b></div>}
        </section>
      </div>
    </div>
  </div>;
}
