"use client";

import { useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { useSitePreferences } from "./site-preferences";
import { ChatView } from "./chat";
import { GuestChatView } from "./guest-chat-view";
import { telHref } from "@/lib/site-contact";

const OPEN_EVENT = "tecsecure-help-open";

const words = {
  uz: { chat: "Chat", call: "Qo‘ng‘iroq qilish", telegram: "Telegram’da yozish", close: "Yopish", unread: (n: number) => `${n} ta yangi` },
  ru: { chat: "Чат", call: "Позвонить", telegram: "Написать в Telegram", close: "Закрыть", unread: (n: number) => `новых: ${n}` },
  en: { chat: "Chat", call: "Call us", telegram: "Write on Telegram", close: "Close", unread: (n: number) => `${n} new` }
} as const;

type Who = "guest" | "customer" | "staff";

/** A speech bubble, the chat's own icon. */
function ChatIcon({ size = 20 }: { size?: number }) {
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M20 12.5a7.5 7.5 0 0 1-11.1 6.6L4 20l1-4.3A7.5 7.5 0 1 1 20 12.5Z" />
  </svg>;
}

function PhoneIcon() {
  return <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 4h3l1.5 4-2 1.3a11 11 0 0 0 7.2 7.2l1.3-2 4 1.5v3a2 2 0 0 1-2.2 2A17 17 0 0 1 3 6.2 2 2 0 0 1 5 4Z" /></svg>;
}

function TelegramIcon() {
  return <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m21 4-18 7 6.5 2.2M21 4l-3 16-8.5-6.8M21 4 9.5 13.2V19l3-3" /></svg>;
}

/** The header button on a phone: opens the same chat as the corner button on a computer. */
export function HelpHeaderButton() {
  const { locale } = useSitePreferences();
  return <button type="button" className="portal-icon-link help-header-button" aria-label={words[locale].chat} title={words[locale].chat} onClick={() => window.dispatchEvent(new Event(OPEN_EVENT))}>
    <ChatIcon />
  </button>;
}

/**
 * The site chat. A computer: a "Chat" button in the corner and a 380×560 window above it that leaves the page
 * usable. A phone: the header button and a full-screen chat that stays above the keyboard. Guests write at once
 * (their conversation is kept behind an HttpOnly cookie the server sets); customers see their own conversations;
 * staff get no chat button. No reply time and no "online" state is promised.
 */
export function HelpPanel({ contact }: { contact: { phone: string; telegram: string } }) {
  const { locale } = useSitePreferences();
  const w = words[locale];
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const [who, setWho] = useState<Who | null>(null);
  const [unread, setUnread] = useState(0);
  const fab = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLElement>(null);
  const opener = useRef<HTMLElement | null>(null);
  const hidden = pathname.startsWith("/admin") || pathname.startsWith("/tg") || pathname.startsWith("/staff");

  // Who is looking, and how many staff replies wait unread (asked once per page, never polled while closed).
  useEffect(() => {
    if (hidden) return;
    let live = true;
    fetch("/api/portal/messages?scope=count", { cache: "no-store" })
      .then(response => response.ok ? response.json() : null)
      .then((data: { guest?: boolean; staff?: boolean; unread?: number } | null) => {
        if (!live || !data) return;
        setWho(data.staff ? "staff" : data.guest ? "guest" : "customer");
        setUnread(data.unread ?? 0);
      })
      .catch(() => { if (live) setWho("guest"); });
    const show = () => { opener.current = document.activeElement instanceof HTMLElement ? document.activeElement : null; setOpen(true); };
    window.addEventListener(OPEN_EVENT, show);
    return () => { live = false; window.removeEventListener(OPEN_EVENT, show); };
  }, [hidden, pathname]);

  // Esc closes and focus goes back to the button that opened the chat.
  useEffect(() => {
    if (!open) return;
    panel.current?.focus();
    const onKey = (event: KeyboardEvent) => { if (event.key === "Escape") close(); };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open]);

  // On a phone the chat fills the screen; when the keyboard opens the visible height shrinks, so the window
  // follows the visual viewport and the composer stays in view.
  useEffect(() => {
    if (!open) return;
    const viewport = window.visualViewport;
    const root = document.documentElement;
    const fit = () => root.style.setProperty("--chat-vh", `${Math.round(viewport?.height ?? window.innerHeight)}px`);
    fit();
    viewport?.addEventListener("resize", fit);
    return () => { viewport?.removeEventListener("resize", fit); root.style.removeProperty("--chat-vh"); };
  }, [open]);

  function close() {
    setOpen(false);
    (opener.current ?? fab.current)?.focus();
  }

  if (hidden || who === "staff") return null;
  return <>
    {who && <button ref={fab} type="button" className="help-fab" aria-expanded={open} aria-label={unread ? `${w.chat}, ${w.unread(unread)}` : w.chat} onClick={() => { opener.current = fab.current; setOpen(value => !value); }}>
      <ChatIcon /><span className="help-fab-label">{w.chat}</span>
      {unread > 0 && <span className="help-fab-count" aria-hidden="true">{unread > 9 ? "9+" : unread}</span>}
    </button>}
    {open && who && <section ref={panel} className="chat-window" role="dialog" aria-modal="false" aria-labelledby="chat-window-title" tabIndex={-1}>
      <header className="chat-window-head">
        <strong id="chat-window-title">Tecsecure</strong>
        <a className="chat-window-icon" href={telHref(contact.phone)} aria-label={`${w.call}: ${contact.phone}`} title={contact.phone}><PhoneIcon /></a>
        <a className="chat-window-icon" href={`https://t.me/${contact.telegram}`} target="_blank" rel="noreferrer" aria-label={w.telegram} title={w.telegram}><TelegramIcon /></a>
        <button type="button" className="chat-window-icon" aria-label={w.close} title={w.close} onClick={close}><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18" /></svg></button>
      </header>
      <div className="chat-window-body">
        {who === "customer" ? <ChatView /> : <GuestChatView onUnread={setUnread} />}
      </div>
    </section>}
  </>;
}
