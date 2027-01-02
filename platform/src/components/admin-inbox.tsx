"use client";

import Link from "next/link";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { ChatText } from "./chat-parts";
import { useSitePreferences } from "./site-preferences";
import { ToastMessage } from "./toast-provider";
import { formatDateTime } from "@/lib/format";
import { AI_SENDER, MESSAGE_MAX } from "@/lib/conversations";
import { MediaUploader } from "./media-uploader";
import { AssignControl, QuickReplies, ReplyTemplatesEditor } from "./staff-work-tools";
import { translateMessage } from "@/lib/server-messages";

const words = {
  uz: { title: "Xabarlar qutisi", back: "Boshqaruv paneli", inbox: "Xabarlar qutisi", open: "Ochiq", closed: "Yopilgan", all: "Hammasi", empty: "Suhbat yo‘q.", unread: (n: number) => `${n} ta yangi`, customer: "Mijoz", staff: "Xodim", reply: "Javob", send: "Yuborish", sending: "Yuborilmoqda…", close: "Suhbatni yopish", reopen: "Qayta ochish", failed: "Yuborilmadi.", filters: "Suhbatlarni saralash" },
  ru: { title: "Входящие", back: "Панель управления", inbox: "Входящие", open: "Открытые", closed: "Закрытые", all: "Все", empty: "Диалогов нет.", unread: (n: number) => `новых: ${n}`, customer: "Клиент", staff: "Сотрудник", reply: "Ответ", send: "Отправить", sending: "Отправляется…", close: "Закрыть диалог", reopen: "Открыть снова", failed: "Не отправлено.", filters: "Фильтр диалогов" },
  en: { title: "Inbox", back: "Admin panel", inbox: "Inbox", open: "Open", closed: "Closed", all: "All", empty: "No conversations.", unread: (n: number) => `${n} new`, customer: "Customer", staff: "Staff", reply: "Reply", send: "Send", sending: "Sending…", close: "Close conversation", reopen: "Reopen", failed: "Not sent.", filters: "Filter conversations" }
} as const;

const aiWords = {
  uz: { sender: "AI yordamchi", person: "Operator kerak", title: "AI tayyorlagan javob", use: "Javobga qo‘yish", check: "Narx, va’da yoki havolani tekshirib yuboring.", handoff: "AI bu savolga xodim javob bersin deb hisobladi." },
  ru: { sender: "AI-помощник", person: "Нужен оператор", title: "Ответ, подготовленный AI", use: "Вставить в ответ", check: "Проверьте цену, обещание или ссылку перед отправкой.", handoff: "AI считает, что на этот вопрос должен ответить сотрудник." },
  en: { sender: "AI helper", person: "Needs a person", title: "Reply prepared by AI", use: "Use as reply", check: "Check the price, promise or link before sending.", handoff: "AI thinks a person should answer this." }
} as const;

const mine = { uz: "Menga", ru: "Мои", en: "Mine" } as const;

type Row = { id: string; reference: string; category: string; subject: string; customerName: string; status: string; lastMessageAt: Date | string; unread: number; preview: string; assignee?: string | null; needsPerson?: boolean };

export function AdminInboxList({ conversations, filter, canEditTemplates = false }: { conversations: Row[]; filter: "OPEN" | "CLOSED" | "ALL" | "MINE"; canEditTemplates?: boolean }) {
  const { locale } = useSitePreferences();
  const w = words[locale];
  return <div className="container page-shell admin-orders">
    <nav className="shop-cats" aria-label={w.filters}>
      {(["OPEN", "MINE", "CLOSED", "ALL"] as const).map(value => <Link key={value} className={`shop-chip${filter === value ? " is-active" : ""}`} href={`/admin/inbox?status=${value}`} aria-current={filter === value ? "true" : undefined}>{value === "OPEN" ? w.open : value === "CLOSED" ? w.closed : value === "MINE" ? mine[locale] : w.all}</Link>)}
    </nav>
    {conversations.length === 0 ? <div className="empty-state">{w.empty}</div> : <ul className="list">{conversations.map(row => <li className="list-row is-clickable-card admin-inbox-row" key={row.id}>
      <div>
        <Link className="card-link" href={`/admin/inbox/${row.id}`}><strong>{row.subject}</strong></Link>
        <p className="small muted">{row.reference} · {row.customerName} · {formatDateTime(row.lastMessageAt)}{row.assignee ? ` · ${row.assignee}` : ""}</p>
        <p className="small">{row.preview}</p>
      </div>
      {row.needsPerson && <span className="order-status is-cancelled">{aiWords[locale].person}</span>}
      {row.unread > 0 && <span className="order-status is-review">{w.unread(row.unread)}</span>}
    </li>)}</ul>}
    {canEditTemplates && <ReplyTemplatesEditor />}
  </div>;
}

type Thread = {
  id: string; reference: string; category: string; subject: string; customerName: string; customerPhone: string | null; status: string;
  customer: { email: string; phone: string | null } | null;
  messages: { id: string; sender: string; body: string; mediaId?: string | null; createdAt: Date | string }[];
  assigneeId?: string | null;
};

/** One conversation: messages as plain text (never HTML), a reply box, and close/reopen. */
export function AdminInboxThread({ conversation, suggestion = null }: { conversation: Thread; suggestion?: { text: string; check: boolean; handoff: boolean } | null }) {
  const { locale } = useSitePreferences();
  const w = words[locale];
  const router = useRouter();
  const [message, setMessage] = useState("");
  const [media, setMedia] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function post(body: unknown) {
    setBusy(true); setError("");
    const response = await fetch(`/api/admin/conversations/${conversation.id}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }).catch(() => null);
    const data = await response?.json().catch(() => ({})) ?? {};
    setBusy(false);
    if (!response?.ok) { setError(typeof data.error === "string" ? translateMessage(data.error, locale) : w.failed); return false; }
    router.refresh();
    return true;
  }
  const phone = conversation.customer?.phone ?? conversation.customerPhone;
  return <div className="container page-shell admin-orders">
    <Link className="small text-link" href="/admin/inbox">← {w.inbox}</Link>
    <h1 className="page-title">{conversation.subject}</h1>
    <p className="small muted">{conversation.reference} · {conversation.customerName}{phone ? <> · <a href={`tel:${phone.replace(/[^\d+]/g, "")}`}>{phone}</a>{!conversation.customer ? " (tasdiqlanmagan)" : ""}</> : null}{conversation.customer ? ` · ${conversation.customer.email}` : ""} · {conversation.status === "CLOSED" ? w.closed : w.open}</p>
    <ToastMessage message={error} variant="error" />
    <section className="panel-card">
      <ol className="admin-thread">{conversation.messages.map(item => <li key={item.id} className={item.sender === "CUSTOMER" ? "is-customer" : "is-staff"}>
        <small className="muted">{item.sender === "CUSTOMER" ? w.customer : item.sender === AI_SENDER ? aiWords[locale].sender : w.staff} · {formatDateTime(item.createdAt)}</small>
        {item.sender === "CUSTOMER" ? <p>{item.body}</p> : <ChatText body={item.body} />}
        {item.mediaId && <a href={`/api/media/${item.mediaId}`} target="_blank" rel="noreferrer"><img className="admin-thread-photo" src={`/api/media/${item.mediaId}?w=480`} alt="" loading="lazy" /></a>}
      </li>)}</ol>
      <AssignControl kind="conversation" id={conversation.id} assigneeId={conversation.assigneeId ?? null} />
      {suggestion && <div className="admin-ai-suggestion">
        <strong>{aiWords[locale].title}</strong>
        <p>{suggestion.text}</p>
        {suggestion.check && <small className="admin-ai-error">{aiWords[locale].check}</small>}
        {suggestion.handoff && <small className="muted">{aiWords[locale].handoff}</small>}
        <button type="button" className="button secondary small" onClick={() => setMessage(suggestion.text.slice(0, MESSAGE_MAX))}>{aiWords[locale].use}</button>
      </div>}
      <QuickReplies onPick={text => setMessage(current => current ? `${current}
${text}` : text)} />
      <form className="form" onSubmit={async event => { event.preventDefault(); if (await post({ message: message.trim(), mediaId: media[media.length - 1] ?? null })) { setMessage(""); setMedia([]); } }}>
        <div className="field"><label htmlFor="inbox-reply">{w.reply}</label><textarea id="inbox-reply" rows={4} required maxLength={MESSAGE_MAX} value={message} onChange={event => setMessage(event.target.value)} /></div>
        <MediaUploader scope="INBOX" value={media} onChange={setMedia} hideLabel />
        <div className="hero-actions">
          <button className="button" disabled={busy || !message.trim()}>{busy ? w.sending : w.send}</button>
          <button type="button" className="button ghost" disabled={busy} onClick={() => void post({ status: conversation.status === "CLOSED" ? "OPEN" : "CLOSED" })}>{conversation.status === "CLOSED" ? w.reopen : w.close}</button>
        </div>
      </form>
    </section>
  </div>;
}
