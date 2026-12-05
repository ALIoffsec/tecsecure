"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { useSitePreferences } from "@/components/site-preferences";
import { MediaUploader } from "@/components/media-uploader";
import { translateMessage } from "@/lib/server-messages";
import { formatDateTime } from "@/lib/format";
import type { ReplyTemplate } from "@/lib/reply-templates";

const words = {
  uz: { assignee: "Mas’ul", nobody: "Biriktirilmagan", me: "Menga biriktirish", templates: "Tezkor javoblar", notes: "Ichki izohlar", notesHint: "Faqat xodimlar ko‘radi, mijozga ko‘rinmaydi.", notePlaceholder: "Izoh yoki ob’ekt haqida eslatma", add: "Qo‘shish", none: "Hali izoh yo‘q.", failed: "Bajarib bo‘lmadi.", editTemplates: "Tezkor javob shablonlari", title: "Nomi", body: "Matni", save: "Saqlash", saved: "Saqlandi.", remove: "Olib tashlash", newTemplate: "Yangi shablon", desktop: "Bu muharrir katta ekran uchun. Uni kompyuterda oching.", openDesktop: "Kompyuterda ochish" },
  ru: { assignee: "Ответственный", nobody: "Не назначен", me: "Назначить себя", templates: "Быстрые ответы", notes: "Внутренние заметки", notesHint: "Видят только сотрудники, клиенту не показываются.", notePlaceholder: "Заметка или напоминание об объекте", add: "Добавить", none: "Заметок пока нет.", failed: "Не удалось выполнить.", editTemplates: "Шаблоны быстрых ответов", title: "Название", body: "Текст", save: "Сохранить", saved: "Сохранено.", remove: "Убрать", newTemplate: "Новый шаблон", desktop: "Этот редактор рассчитан на большой экран. Откройте его на компьютере.", openDesktop: "Открыть на компьютере" },
  en: { assignee: "In charge", nobody: "Not assigned", me: "Assign to me", templates: "Quick replies", notes: "Internal notes", notesHint: "Only staff see these; the customer never does.", notePlaceholder: "A note or a reminder about the site", add: "Add", none: "No notes yet.", failed: "That did not work.", editTemplates: "Quick reply templates", title: "Title", body: "Text", save: "Save", saved: "Saved.", remove: "Remove", newTemplate: "New template", desktop: "This editor needs a large screen. Open it on a computer.", openDesktop: "Open on a computer" }
} as const;

type StaffMember = { id: string; name: string; requests: boolean };

// One request for the whole page, however many cards show the control.
let staffList: Promise<{ staff: StaffMember[]; me: string }> | null = null;
const loadStaff = () => staffList ??= call("/api/admin/staff-list", "GET").then(({ ok, data }) => ok ? { staff: data.staff ?? [], me: data.me ?? "" } : { staff: [], me: "" });

async function call(url: string, method: string, body?: unknown) {
  const response = await fetch(url, { method, headers: body ? { "Content-Type": "application/json" } : undefined, body: body ? JSON.stringify(body) : undefined }).catch(() => null);
  const data = await response?.json().catch(() => ({})) ?? {};
  return { ok: Boolean(response?.ok), data };
}

/** Who looks after a request or conversation, with "Assign to me". The API checks who may take it. */
export function AssignControl({ kind, id, assigneeId }: { kind: "request" | "conversation"; id: string; assigneeId: string | null }) {
  const { locale } = useSitePreferences();
  const w = words[locale];
  const router = useRouter();
  const [staff, setStaff] = useState<StaffMember[]>([]);
  const [me, setMe] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  useEffect(() => { void loadStaff().then(data => { setStaff(data.staff); setMe(data.me); }); }, []);
  const options = kind === "request" ? staff.filter(person => person.requests) : staff;
  async function assign(value: string | null) {
    setBusy(true); setError("");
    const url = kind === "request" ? `/api/admin/requests/${id}/assign` : `/api/admin/conversations/${id}`;
    const result = await call(url, kind === "request" ? "PATCH" : "POST", { assigneeId: value });
    setBusy(false);
    if (!result.ok) { setError(typeof result.data.error === "string" ? translateMessage(result.data.error, locale) : w.failed); return; }
    router.refresh();
  }
  return <div className="staff-assign">
    <label className="field small"><span>{w.assignee}</span>
      <select value={assigneeId ?? ""} disabled={busy} onChange={event => void assign(event.target.value || null)}>
        <option value="">{w.nobody}</option>
        {options.map(person => <option key={person.id} value={person.id}>{person.name}</option>)}
      </select>
    </label>
    {me && assigneeId !== me && options.some(person => person.id === me) && <button type="button" className="button secondary small" disabled={busy} onClick={() => void assign(me)}>{w.me}</button>}
    {error && <p className="notice error" role="alert">{error}</p>}
  </div>;
}

/** Quick replies set by admins; picking one fills the reply box. */
export function QuickReplies({ onPick }: { onPick: (text: string) => void }) {
  const { locale } = useSitePreferences();
  const w = words[locale];
  const [templates, setTemplates] = useState<ReplyTemplate[]>([]);
  useEffect(() => { void call("/api/admin/reply-templates", "GET").then(({ ok, data }) => { if (ok) setTemplates(data.templates ?? []); }); }, []);
  if (!templates.length) return null;
  return <nav className="shop-cats staff-templates" aria-label={w.templates}>
    {templates.map(template => <button key={template.title} type="button" className="shop-chip" onClick={() => onPick(template.body)}>{template.title}</button>)}
  </nav>;
}

type Note = { id: string; body: string; mediaId: string | null; createdAt: string; author: { name: string } | null };

/** Internal notes on a request, with an optional photo (never shown to the customer). */
export function RequestNotes({ requestId }: { requestId: string }) {
  const { locale } = useSitePreferences();
  const w = words[locale];
  const [notes, setNotes] = useState<Note[] | null>(null);
  const [text, setText] = useState("");
  const [media, setMedia] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  // Loaded when the card is opened (in view), not for every card on the page.
  const root = useRef<HTMLElement>(null);
  useEffect(() => {
    const element = root.current;
    if (!element) return;
    const observer = new IntersectionObserver(entries => {
      if (!entries.some(entry => entry.isIntersecting)) return;
      observer.disconnect();
      void call(`/api/admin/requests/${requestId}/notes`, "GET").then(({ ok, data }) => setNotes(ok ? data.notes ?? [] : []));
    });
    observer.observe(element);
    return () => observer.disconnect();
  }, [requestId]);
  async function add() {
    if (!text.trim()) return;
    setBusy(true); setError("");
    const result = await call(`/api/admin/requests/${requestId}/notes`, "POST", { body: text.trim(), mediaId: media[media.length - 1] ?? null });
    setBusy(false);
    if (!result.ok) { setError(typeof result.data.error === "string" ? translateMessage(result.data.error, locale) : w.failed); return; }
    setNotes(current => [...(current ?? []), result.data.note]);
    setText(""); setMedia([]);
  }
  return <section ref={root} className="staff-notes" aria-label={w.notes}>
    <h4>{w.notes}</h4>
    <p className="small muted">{w.notesHint}</p>
    {notes === null ? null : notes.length === 0 ? <p className="small muted">{w.none}</p> : <ol className="staff-notes-list">{notes.map(note => <li key={note.id}>
      <small className="muted">{note.author?.name ?? "—"} · {formatDateTime(note.createdAt)}</small>
      <p>{note.body}</p>
      {note.mediaId && <a href={`/api/media/${note.mediaId}`} target="_blank" rel="noreferrer"><img src={`/api/media/${note.mediaId}?w=320`} alt="" loading="lazy" /></a>}
    </li>)}</ol>}
    <div className="field"><textarea rows={2} maxLength={2000} value={text} placeholder={w.notePlaceholder} onChange={event => setText(event.target.value)} /></div>
    <MediaUploader scope="REQUESTS" value={media} onChange={setMedia} hideLabel />
    {error && <p className="notice error" role="alert">{error}</p>}
    <button type="button" className="button secondary small" disabled={busy || !text.trim()} onClick={() => void add()}>{w.add}</button>
  </section>;
}

/** Founders and admins: the quick reply list staff pick from in the inbox. */
export function ReplyTemplatesEditor() {
  const { locale } = useSitePreferences();
  const w = words[locale];
  const [rows, setRows] = useState<ReplyTemplate[] | null>(null);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  useEffect(() => { void call("/api/admin/reply-templates", "GET").then(({ ok, data }) => setRows(ok ? data.templates ?? [] : [])); }, []);
  if (!rows) return null;
  async function save() {
    const result = await call("/api/admin/reply-templates", "PUT", { templates: rows?.filter(row => row.title.trim() && row.body.trim()) });
    setMessage(result.ok ? { ok: true, text: w.saved } : { ok: false, text: typeof result.data.error === "string" ? translateMessage(result.data.error, locale) : w.failed });
  }
  return <details className="admin-records-accordion staff-templates-editor">
    <summary>{w.editTemplates} · {rows.length}</summary>
    <div className="form">
      {rows.map((row, index) => <div className="form-row" key={index}>
        <div className="field"><label>{w.title}</label><input maxLength={60} value={row.title} onChange={event => setRows(rows.map((item, at) => at === index ? { ...item, title: event.target.value } : item))} /></div>
        <div className="field"><label>{w.body}</label><textarea rows={2} maxLength={1000} value={row.body} onChange={event => setRows(rows.map((item, at) => at === index ? { ...item, body: event.target.value } : item))} /></div>
        <button type="button" className="button ghost small" onClick={() => setRows(rows.filter((_, at) => at !== index))}>{w.remove}</button>
      </div>)}
      <div className="hero-actions">
        <button type="button" className="button secondary" disabled={rows.length >= 30} onClick={() => setRows([...rows, { title: "", body: "" }])}>{w.newTemplate}</button>
        <button type="button" className="button" onClick={() => void save()}>{w.save}</button>
      </div>
      {message && <p className={`notice ${message.ok ? "" : "error"}`} role={message.ok ? "status" : "alert"}>{message.text}</p>}
    </div>
  </details>;
}

/** Inside the staff Mini App, big editors show this short note and a link that opens the page in a full browser. */
export function DesktopOnlyNote({ path }: { path: string }) {
  const { locale } = useSitePreferences();
  const w = words[locale];
  const [inApp, setInApp] = useState(false);
  useEffect(() => { try { setInApp(sessionStorage.getItem("tecsecure-tma") === "staff"); } catch { setInApp(false); } }, []);
  if (!inApp) return null;
  const open = () => {
    const url = new URL(path, window.location.origin).toString();
    const telegram = (window as unknown as { Telegram?: { WebApp?: { openLink?: (url: string) => void } } }).Telegram?.WebApp;
    if (telegram?.openLink) telegram.openLink(url); else window.open(url, "_blank", "noopener");
  };
  return <div className="desktop-only-note"><p>{w.desktop}</p><button type="button" className="button secondary small" onClick={open}>{w.openDesktop}</button></div>;
}
