"use client";

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { useSitePreferences } from "./site-preferences";
import { UiIcon } from "./ui-icon";
import { ChatAiNote, ChatGreeting, ChatText, aiBadge, useChatPoll } from "./chat-parts";
import { formatTime } from "@/lib/format";
import { translateMessage } from "@/lib/server-messages";
import { MESSAGE_MAX } from "@/lib/conversations";
import { mergeMessages, mergeNew, newestAt, pollCursor, serialQueue } from "@/lib/chat-poll";

const words = {
  uz: { placeholder: "Xabar yozing", send: "Yuborish", sending: "yuborilmoqda…", failed: "Yuborilmadi", retry: "Qayta yuborish", loading: "Yuklanmoqda…", you: "Siz", staff: "Tecsecure", staffRole: "Xodim", phoneAsk: "Javobni telefon orqali ham olmoqchi bo‘lsangiz, raqamingizni qoldiring.", phoneLabel: "Telefon raqami", save: "Saqlash", saved: "Raqam saqlandi.", badPhone: "Raqamni +998 bilan to‘liq yozing." },
  ru: { placeholder: "Напишите сообщение", send: "Отправить", sending: "отправляется…", failed: "Не отправлено", retry: "Отправить снова", loading: "Загрузка…", you: "Вы", staff: "Tecsecure", staffRole: "Сотрудник", phoneAsk: "Если хотите получить ответ и по телефону, оставьте номер.", phoneLabel: "Номер телефона", save: "Сохранить", saved: "Номер сохранён.", badPhone: "Введите номер полностью, с +998." },
  en: { placeholder: "Write a message", send: "Send", sending: "sending…", failed: "Not sent", retry: "Send again", loading: "Loading…", you: "You", staff: "Tecsecure", staffRole: "Staff", phoneAsk: "If you would also like the answer by phone, leave your number.", phoneLabel: "Phone number", save: "Save", saved: "Number saved.", badPhone: "Enter the full number with +998." }
} as const;

type Message = { id: string; fromStaff: boolean; ai?: boolean; body: string; mediaId?: string | null; createdAt: string; state?: "sending" | "failed" };
type Conversation = { id: string; status: string; hasPhone: boolean; messages: Message[] };

const enterSends = () => typeof window !== "undefined" && window.matchMedia?.("(hover: hover) and (pointer: fine)").matches === true;

/**
 * A guest's chat with staff, without an account. The server keeps the guest's conversation behind an HttpOnly
 * cookie it sets with the first message; this view never sees the key. Text only. After the first message the
 * guest may leave a phone number (optional, unverified, never tied to an account).
 */
export function GuestChatView({ onUnread }: { onUnread?: (count: number) => void }) {
  const { locale } = useSitePreferences();
  const w = words[locale];
  const [conversation, setConversation] = useState<Conversation | null | undefined>(undefined);
  const [pending, setPending] = useState<Message[]>([]);
  const [text, setText] = useState("");
  const [error, setError] = useState("");
  const [assistant, setAssistant] = useState(false);
  const [phone, setPhone] = useState("");
  const [phoneNote, setPhoneNote] = useState("");
  const thread = useRef<HTMLOListElement>(null);
  const input = useRef<HTMLTextAreaElement>(null);
  // The conversation id and the newest message the server returned live in refs, so a send or poll started
  // later never works from an old render; sends go out one at a time.
  const conversationId = useRef<string | null>(null);
  const newestFetched = useRef<string | null>(null);
  const queue = useRef(serialQueue());
  // What is on screen, for telling a really new polled message from one already shown.
  const shownRef = useRef<Message[]>([]);
  const noteFetched = (messages: { createdAt: string }[]) => {
    const newest = newestAt([...messages, ...(newestFetched.current ? [{ createdAt: newestFetched.current }] : [])]);
    newestFetched.current = newest;
  };

  const markRead = useCallback((id: string) => {
    void fetch("/api/chat/guest", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id, read: true }) }).catch(() => {});
    onUnread?.(0);
  }, [onUnread]);

  useEffect(() => {
    let live = true;
    void fetch("/api/chat/guest", { cache: "no-store" }).then(response => response.ok ? response.json() : null).then((data: { conversation: Conversation | null; unread: number; assistant?: boolean } | null) => {
      if (!live) return;
      setAssistant(data?.assistant === true);
      setConversation(data?.conversation ?? null);
      if (data?.conversation) {
        conversationId.current = data.conversation.id;
        noteFetched(data.conversation.messages);
        if (data.unread > 0) markRead(data.conversation.id);
      }
    }).catch(() => { if (live) setConversation(null); });
    return () => { live = false; };
  }, [markRead]);

  const poll = useCallback(async () => {
    const id = conversationId.current;
    if (!id) return false;
    const after = newestFetched.current ? pollCursor([{ createdAt: newestFetched.current }]) : null;
    const response = await fetch(`/api/chat/guest?id=${encodeURIComponent(id)}${after ? `&after=${encodeURIComponent(after)}` : ""}`, { cache: "no-store" });
    if (!response.ok) return false;
    const data = await response.json() as { conversation: Conversation | null };
    const incoming = data.conversation?.messages ?? [];
    noteFetched(incoming);
    const { added, messages } = mergeNew(shownRef.current, incoming);
    if (!added.length) return false;
    shownRef.current = messages;
    setConversation(current => current ? { ...current, status: data.conversation?.status ?? current.status, messages: mergeMessages(current.messages, added) } : current);
    if (added.some(message => message.fromStaff)) markRead(id);
    return true;
  }, [markRead]);
  useChatPoll(Boolean(conversation), poll);

  useEffect(() => { shownRef.current = conversation?.messages ?? []; }, [conversation]);
  const shown = [...(conversation?.messages ?? []), ...pending];
  useLayoutEffect(() => {
    const element = thread.current;
    if (element) element.scrollTop = element.scrollHeight;
  }, [shown.length]);

  useLayoutEffect(() => {
    const element = input.current;
    if (!element) return;
    element.style.height = "auto";
    const line = parseFloat(getComputedStyle(element).lineHeight) || 22;
    element.style.height = `${Math.min(element.scrollHeight, line * 4 + 16)}px`;
  }, [text]);

  function deliver(body: string, localId: string) {
    return queue.current(() => post(body, localId));
  }

  async function post(body: string, localId: string) {
    const id = conversationId.current;
    const response = await fetch("/api/chat/guest", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ message: body, ...(id ? { id } : {}) }) }).catch(() => null);
    const data = await response?.json().catch(() => ({})) ?? {};
    if (!response?.ok) {
      setPending(list => list.map(item => item.id === localId ? { ...item, state: "failed" } : item));
      if (typeof data.error === "string") setError(translateMessage(data.error, locale));
      return;
    }
    conversationId.current = data.id;
    const sent: Message = { id: data.message.id, fromStaff: false, body, createdAt: data.message.createdAt };
    setPending(list => list.filter(item => item.id !== localId));
    setConversation(current => current ? { ...current, messages: mergeMessages(current.messages, [sent]) } : { id: data.id, status: "OPEN", hasPhone: false, messages: [sent] });
  }

  function send() {
    const body = text.trim();
    if (!body) return;
    setError("");
    const localId = `local-${Date.now()}`;
    setPending(list => [...list, { id: localId, fromStaff: false, body, createdAt: new Date().toISOString(), state: "sending" }]);
    setText("");
    void deliver(body, localId);
  }

  async function savePhone() {
    if (!conversation) return;
    const response = await fetch("/api/chat/guest", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id: conversation.id, phone }) }).catch(() => null);
    if (!response?.ok) { setPhoneNote(w.badPhone); return; }
    setPhoneNote(w.saved);
    setConversation(current => current ? { ...current, hasPhone: true } : current);
  }

  if (conversation === undefined) return <p className="muted chat-loading" role="status">{w.loading}</p>;
  const askPhone = Boolean(conversation && !conversation.hasPhone && conversation.messages.length > 0);

  return <div className="chat">
    <ol className="chat-thread" ref={thread} aria-live="polite">
      {shown.length === 0 && <ChatGreeting onPick={(question) => { setText(question); input.current?.focus(); }} />}
      {shown.map(message => <li key={message.id} className="chat-item">
        <div className={`chat-bubble ${message.fromStaff ? "from-staff" : "from-me"}${message.state === "failed" ? " is-failed" : ""}`}>
          <span className="sr-only">{message.fromStaff ? w.staff : w.you}: </span>
          {message.fromStaff ? <ChatText body={message.body} /> : <p>{message.body}</p>}
          {message.mediaId && <a className="chat-photo" href={`/api/media/${message.mediaId}`} target="_blank" rel="noreferrer"><img src={`/api/media/${message.mediaId}?w=640`} alt="" loading="lazy" /></a>}
          <small>{message.state === "sending" ? w.sending : message.state === "failed" ? w.failed : message.fromStaff ? `${formatTime(message.createdAt)} · ${message.ai ? aiBadge(locale) : w.staffRole}` : formatTime(message.createdAt)}</small>
        </div>
        {message.state === "failed" && <button type="button" className="text-link chat-retry" onClick={() => { setPending(list => list.map(item => item.id === message.id ? { ...item, state: "sending" } : item)); void deliver(message.body, message.id); }}>{w.retry}</button>}
      </li>)}
      {(askPhone || phoneNote === w.saved) && <li className="chat-item chat-phone-ask">
        {phoneNote === w.saved ? <p role="status">{w.saved}</p> : <form onSubmit={event => { event.preventDefault(); void savePhone(); }}>
          <p>{w.phoneAsk}</p>
          <div>
            <label className="sr-only" htmlFor="guest-chat-phone">{w.phoneLabel}</label>
            <input id="guest-chat-phone" type="tel" inputMode="tel" autoComplete="tel" placeholder="+998" value={phone} onChange={event => { setPhone(event.target.value); setPhoneNote(""); }} />
            <button type="submit" className="button secondary" disabled={!phone.trim()}>{w.save}</button>
          </div>
          {phoneNote && <small role="alert">{phoneNote}</small>}
        </form>}
      </li>}
    </ol>
    {assistant && <ChatAiNote />}
    {error && <p className="notice error" role="alert">{error}</p>}
    <form className="chat-composer" onSubmit={event => { event.preventDefault(); send(); }}>
      <label className="sr-only" htmlFor="guest-chat-input">{w.placeholder}</label>
      <textarea id="guest-chat-input" ref={input} rows={1} maxLength={MESSAGE_MAX} placeholder={w.placeholder} value={text}
        onChange={event => setText(event.target.value)}
        onKeyDown={event => { if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing && enterSends()) { event.preventDefault(); send(); } }} />
      <button type="submit" className="button chat-send" disabled={!text.trim()} aria-label={w.send} title={w.send}><UiIcon name="send" size={18} /></button>
    </form>
  </div>;
}
