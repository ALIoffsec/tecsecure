"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { useSitePreferences } from "@/components/site-preferences";
import { SiteDialog } from "@/components/site-dialog";
import { UiIcon, type IconName } from "@/components/ui-icon";
import { translateMessage } from "@/lib/server-messages";
import { canTransitionRequest } from "@/lib/request-status";
import { formatDate, formatNumber } from "@/lib/format";
import { LOST_REASONS, type Attention, type CrmPower, type LostReason } from "@/lib/crm-rules";
import type { CrmCard } from "@/lib/crm-requests";
import { crmWords, type CrmWords } from "./crm-words";

export function useCrmWords() {
  const { locale } = useSitePreferences();
  return { locale, w: crmWords[locale] };
}

/** Sends a change; null when it worked, otherwise what to show. */
export async function send(url: string, method: string, body: unknown, locale: "uz" | "ru" | "en"): Promise<{ error: string | null; data: Record<string, unknown> }> {
  const response = await fetch(url, { method, headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }).catch(() => null);
  const data = (await response?.json().catch(() => null) ?? {}) as Record<string, unknown>;
  return { error: response?.ok ? null : typeof data.error === "string" ? translateMessage(data.error, locale) : crmWords[locale].failed, data };
}

/** One change at a time for a button or form: busy, the error, and a page refresh when it worked. */
export function useSend() {
  const { locale } = useSitePreferences();
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function run(url: string, method: string, body: unknown): Promise<boolean> {
    setBusy(true); setError("");
    const result = await send(url, method, body, locale);
    setBusy(false);
    if (result.error) { setError(result.error); return false; }
    router.refresh();
    return true;
  }
  return { busy, error, setError, run };
}

/** The server's clock at first (so the page matches), then the device's, every half minute. */
export function useNow(server: string): number {
  const [now, setNow] = useState(() => Date.parse(server));
  useEffect(() => {
    const tick = () => setNow(Date.now());
    tick();
    const timer = window.setInterval(tick, 30_000);
    return () => window.clearInterval(timer);
  }, []);
  return now;
}

/** "2 h left" or "35 min late". */
export function dueText(at: string, now: number, w: CrmWords): { late: boolean; text: string } {
  const minutes = Math.round((Date.parse(at) - now) / 60_000);
  const size = Math.abs(minutes);
  const length = size < 60 ? `${size} ${w.units.m}` : size < 48 * 60 ? `${Math.round(size / 60)} ${w.units.h}` : `${Math.round(size / 1440)} ${w.units.d}`;
  return { late: minutes < 0, text: `${length} ${minutes < 0 ? w.late : w.left}` };
}

/** Date fields show and take Tashkent time whatever the device's zone is. */
const OFFSET = 5 * 60 * 60 * 1000;
export const toField = (at: number) => new Date(at + OFFSET).toISOString().slice(0, 16);
export const fromField = (value: string): string | null => {
  const date = new Date(`${value}:00+05:00`);
  return value && !Number.isNaN(date.getTime()) ? date.toISOString() : null;
};

/** A whole-so'm sum from what was typed; null for empty, undefined when it is not a number. */
export function readSum(raw: string): number | null | undefined {
  const digits = raw.replace(/\s/g, "");
  if (!digits) return null;
  return /^\d{1,10}$/.test(digits) && Number(digits) <= 2_000_000_000 ? Number(digits) : undefined;
}
export const sumText = (som: number, w: CrmWords) => `${formatNumber(som, 0)} ${w.som}`;

export function CrmTabs({ active, power }: { active: "day" | "requests" | "team" | "settings"; power: CrmPower }) {
  const { w } = useCrmWords();
  const tabs: { key: typeof active; href: string; icon: IconName; show: boolean }[] = [
    { key: "day", href: "/admin/crm", icon: "sun", show: true },
    { key: "requests", href: "/admin/crm/requests", icon: "clipboard", show: power.scope !== "NONE" },
    { key: "team", href: "/admin/crm/team", icon: "users", show: power.team },
    { key: "settings", href: "/admin/crm/settings", icon: "settings", show: power.settings }
  ];
  const shown = tabs.filter(tab => tab.show);
  if (shown.length < 2) return null;
  return <nav className="crm-tabs" aria-label={w.sections}>{shown.map(tab => <Link key={tab.key} href={tab.href} aria-current={tab.key === active ? "page" : undefined}><UiIcon name={tab.icon} size={16} />{w.tabs[tab.key]}</Link>)}</nav>;
}

const attentionIcon: Record<Attention, IconName> = { LATE: "alert", TASK_LATE: "clock", NO_TASK: "check", STUCK: "refresh" };

/** What needs a look on a request: an icon and words, never the colour alone. */
export function Marks({ card }: { card: Pick<CrmCard, "attention" | "high"> }) {
  const { w } = useCrmWords();
  if (!card.attention.length && !card.high) return null;
  return <ul className="crm-marks">
    {card.high && <li className="is-high"><UiIcon name="bell" size={12} />{w.high}</li>}
    {card.attention.map(kind => <li key={kind} className={kind === "LATE" || kind === "TASK_LATE" ? "is-late" : undefined}><UiIcon name={attentionIcon[kind]} size={12} />{w.attention[kind]}</li>)}
  </ul>;
}

/** The person's initials in a small circle, with the name beside it. */
export function Person({ person, empty }: { person: { name: string } | null; empty: string }) {
  if (!person) return <span className="crm-person is-empty">{empty}</span>;
  const initials = person.name.trim().split(/\s+/).slice(0, 2).map(part => part[0]?.toLocaleUpperCase() ?? "").join("");
  return <span className="crm-person"><span className="crm-avatar" aria-hidden="true">{initials}</span>{person.name}</span>;
}

/** Puts a free request on the one pressing it. */
export function TakeButton({ id, me, small = true }: { id: string; me: string; small?: boolean }) {
  const { w } = useCrmWords();
  const { busy, error, run } = useSend();
  return <>
    <button type="button" className={`button ${small ? "small" : ""}`} disabled={busy} onClick={() => void run(`/api/admin/requests/${id}/assign`, "PATCH", { assigneeId: me })}>{w.take}</button>
    {error && <p className="form-error" role="alert">{error}</p>}
  </>;
}

/** Whether staff with this role can close the request as lost, and how: rejected before agreement, cancelled after. */
export function lossStatus(status: CrmCard["status"], power: CrmPower): "REJECTED" | "CANCELLED" | null {
  return (["REJECTED", "CANCELLED"] as const).find(to => power.statuses.includes(to) && canTransitionRequest(status, to, false)) ?? null;
}

/** Asks why a request was lost before closing it. */
export function LostDialog({ id, to, onClose, onDone }: { id: string; to: "REJECTED" | "CANCELLED"; onClose: () => void; onDone: () => void }) {
  const { w } = useCrmWords();
  const { busy, error, run } = useSend();
  const [reason, setReason] = useState<LostReason | "">("");
  const [note, setNote] = useState("");
  return <SiteDialog title={w.lose.title} className="admin-product-dialog crm-dialog" onClose={onClose}>
    <form className="form" onSubmit={async event => {
      event.preventDefault();
      if (reason && await run(`/api/requests/${id}`, "PATCH", { status: to, lostReason: reason, ...(note.trim() ? { note: note.trim() } : {}) })) onDone();
    }}>
      <fieldset className="crm-choices"><legend className="small muted">{w.lose.hint}</legend>
        {LOST_REASONS.map(item => <label key={item}><input type="radio" name="reason" required checked={reason === item} onChange={() => setReason(item)} /><span>{w.lost[item]}</span></label>)}
      </fieldset>
      <label className="field"><span>{w.lose.note}</span><textarea rows={2} maxLength={1000} value={note} onChange={event => setNote(event.target.value)} /></label>
      {error && <p className="notice error" role="alert">{error}</p>}
      <div className="hero-actions">
        <button type="submit" className="button danger" disabled={busy || !reason}>{to === "REJECTED" ? w.lose.reject : w.lose.cancelWork}</button>
        <button type="button" className="button secondary" onClick={onClose}>{w.cancel}</button>
      </div>
    </form>
  </SiteDialog>;
}

/** One request as a row: who, what, how long it waits, who has it. */
export function CrmRow({ card, now, me, canTake, due }: { card: CrmCard; now: number; me: string; canTake: boolean; due?: string | null }) {
  const { w } = useCrmWords();
  const left = due ? dueText(due, now, w) : null;
  return <li className="crm-row">
    <Link className="crm-row-main" href={`/admin/crm/requests/${card.id}`}>
      <strong>{card.name || w.noName}</strong>
      <small>{[card.service, card.place, formatDate(card.createdAt)].filter(Boolean).join(" · ")}</small>
      <Marks card={card} />
    </Link>
    <div className="crm-row-side">
      {left && <span className={`crm-due ${left.late ? "is-late" : ""}`}>{left.text}</span>}
      {card.assignee ? <Person person={card.assignee} empty={w.nobody} /> : canTake ? <TakeButton id={card.id} me={me} /> : <Person person={null} empty={w.nobody} />}
      <a className="crm-call" href={`tel:${card.phone.replace(/[^\d+]/g, "")}`} aria-label={`${w.call}: ${card.name || card.phone}`}><UiIcon name="phone" size={16} /></a>
    </div>
  </li>;
}
