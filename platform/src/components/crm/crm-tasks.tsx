"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";
import { UiIcon, type IconName } from "@/components/ui-icon";
import { formatDateTime } from "@/lib/format";
import { TASK_KINDS, type TaskKind } from "@/lib/crm-rules";
import type { CrmTaskView } from "@/lib/crm-requests";
import { dueText, fromField, toField, useCrmWords, useSend } from "./crm-shared";

const kindIcon: Record<TaskKind, IconName> = { CALL: "phone", VISIT: "truck", QUOTE: "receipt", MESSAGE: "mail", OTHER: "check" };

/** One planned step: finish it with its result, or move it to another time. */
export function TaskRow({ task, now, canAct, request, showPerson = false }: { task: CrmTaskView; now: number; canAct: boolean; request?: { id: string; name: string; phone: string }; showPerson?: boolean }) {
  const { w } = useCrmWords();
  const { busy, error, run } = useSend();
  const [open, setOpen] = useState(false);
  const [result, setResult] = useState("");
  const due = dueText(task.dueAt, now, w);
  const url = `/api/admin/crm/tasks/${task.id}`;
  const text = <><strong><UiIcon name={kindIcon[task.kind as TaskKind] ?? "check"} size={14} />{task.title}</strong>
    <small>{[request?.name || (request ? w.noName : null), showPerson || !request ? task.assignee : null, formatDateTime(task.dueAt)].filter(Boolean).join(" · ")}</small></>;
  return <li className="crm-row crm-task">
    {request ? <Link className="crm-row-main" href={`/admin/crm/requests/${request.id}`}>{text}</Link> : <div className="crm-row-main">{text}</div>}
    <div className="crm-row-side">
      <span className={`crm-due ${due.late ? "is-late" : ""}`}>{due.text}</span>
      {request && <a className="crm-call" href={`tel:${request.phone.replace(/[^\d+]/g, "")}`} aria-label={`${w.call}: ${request.name || request.phone}`}><UiIcon name="phone" size={16} /></a>}
      {canAct && !open && <button type="button" className="button secondary small" onClick={() => setOpen(true)}>{w.one.done}</button>}
    </div>
    {open && <form className="crm-task-form" onSubmit={async event => { event.preventDefault(); await run(url, "PATCH", { done: true, ...(result.trim() ? { result: result.trim() } : {}) }); }}>
      <input className="input" autoFocus maxLength={500} value={result} placeholder={w.one.result} aria-label={w.one.result} onChange={event => setResult(event.target.value)} />
      <button type="submit" className="button small" disabled={busy}>{w.one.finish}</button>
      <button type="button" className="button secondary small" disabled={busy} onClick={async () => { if (await run(url, "PATCH", { dueAt: quickTime(now, "tomorrow") })) setOpen(false); }}>{w.one.quick.tomorrow}</button>
      <button type="button" className="button ghost small" onClick={() => setOpen(false)}>{w.cancel}</button>
    </form>}
    {error && <p className="form-error" role="alert">{error}</p>}
  </li>;
}

/** An hour from now, or ten in the morning (Tashkent) tomorrow or in three days. */
export function quickTime(now: number, which: "hour" | "tomorrow" | "three"): string {
  if (which === "hour") return new Date(now + 3_600_000).toISOString();
  const day = 86_400_000, midnight = Math.floor((now + 18_000_000) / day) * day - 18_000_000;
  return new Date(midnight + (which === "tomorrow" ? 1 : 3) * day + 10 * 3_600_000).toISOString();
}

/** Plans the next step: what, when and who. */
export function TaskForm({ requestId, people, me, now }: { requestId: string; people: { id: string; name: string }[]; me: string; now: number }) {
  const { w } = useCrmWords();
  const { busy, error, setError, run } = useSend();
  const [kind, setKind] = useState<TaskKind>("CALL");
  const [title, setTitle] = useState("");
  const [when, setWhen] = useState("");
  const [whom, setWhom] = useState(me);
  async function save(event: FormEvent) {
    event.preventDefault();
    const dueAt = fromField(when);
    if (!dueAt) { setError(w.one.when); return; }
    if (await run("/api/admin/crm/tasks", "POST", { requestId, kind, title: title.trim() || w.kinds[kind], dueAt, assigneeId: whom })) { setTitle(""); setWhen(""); }
  }
  return <form className="crm-plan" onSubmit={save}>
    <div className="crm-kinds" role="group" aria-label={w.one.plan}>{TASK_KINDS.map(item => <button key={item} type="button" className={`shop-chip ${kind === item ? "is-active" : ""}`} aria-pressed={kind === item} onClick={() => setKind(item)}><UiIcon name={kindIcon[item]} size={14} />{w.kinds[item]}</button>)}</div>
    <input className="input" value={title} maxLength={200} placeholder={w.one.what} aria-label={w.one.what} onChange={event => setTitle(event.target.value)} />
    <div className="crm-plan-row">
      <label className="field"><span>{w.one.when}</span><input type="datetime-local" required value={when} onChange={event => setWhen(event.target.value)} /></label>
      {people.length > 1 && <label className="field"><span>{w.one.whom}</span><select value={whom} onChange={event => setWhom(event.target.value)}>{people.map(person => <option key={person.id} value={person.id}>{person.id === me ? w.one.me : person.name}</option>)}</select></label>}
    </div>
    <div className="crm-inline">{(["hour", "tomorrow", "three"] as const).map(item => <button key={item} type="button" className="button secondary small" onClick={() => setWhen(toField(Date.parse(quickTime(now, item))))}>{w.one.quick[item]}</button>)}</div>
    {error && <p className="notice error" role="alert">{error}</p>}
    <button type="submit" className="button" disabled={busy || !when}>{w.one.plan}</button>
  </form>;
}
