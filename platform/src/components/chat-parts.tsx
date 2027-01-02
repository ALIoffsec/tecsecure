"use client";

import { useEffect, useRef } from "react";
import { useSitePreferences } from "./site-preferences";
import { ChatCards } from "./chat-cards";
import { splitChatMessage } from "@/lib/chat-cards";
import { CHAT_POLL_FAST_MS, chatPollDelay } from "@/lib/chat-poll";

export const chatStartWords = {
  uz: { hello: "Assalomu alaykum! Nima yordam kerak?", questions: ["Kamera o‘rnatish narxi", "Buyurtmam qayerda?", "Mahsulot tanlashda yordam"] },
  ru: { hello: "Здравствуйте! Чем помочь?", questions: ["Цена установки камер", "Где мой заказ?", "Помощь с выбором товара"] },
  en: { hello: "Hello! How can we help?", questions: ["Camera installation price", "Where is my order?", "Help choosing a product"] }
} as const;

const aiWords = {
  uz: { badge: "AI yordamchi", note: "Bu yerda AI yordamchi ham bor. Unga savolingiz matni ko‘rinadi, maxfiy ma’lumot yozmang.", more: "Batafsil" },
  ru: { badge: "AI-помощник", note: "Здесь помогает и AI. Ему виден текст вашего вопроса, не пишите конфиденциальные данные.", more: "Подробнее" },
  en: { badge: "AI helper", note: "An AI helper works here too. It sees the text of your question, so do not write confidential details.", more: "Details" }
} as const;
export const aiBadge = (locale: keyof typeof aiWords) => aiWords[locale].badge;

/** Told before the first message, for as long as the helper is on. */
export function ChatAiNote() {
  const { locale } = useSitePreferences();
  return <p className="small muted chat-note">{aiWords[locale].note} <a className="text-link" href="/privacy">{aiWords[locale].more}</a></p>;
}

const OWN_LINK = /(https:\/\/(?:www\.)?tecsecure\.uz\/[^\s<>"]+)/;
/** A message as plain text. Products, services and lessons it points at follow as pictured cards; other links to this site can be pressed. */
export function ChatText({ body }: { body: string }) {
  const { text, cards } = splitChatMessage(body);
  return <>{text && <p>{text.split(OWN_LINK).map((part, index) => index % 2 ? <a key={index} className="text-link" href={part}>{part.replace(/^https:\/\/(www\.)?/, "")}</a> : part)}</p>}{cards.length > 0 && <ChatCards links={cards} />}</>;
}

/** An empty chat: a greeting bubble and three ready questions. A question fills the box; it is not sent by itself. */
export function ChatGreeting({ onPick }: { onPick: (text: string) => void }) {
  const { locale } = useSitePreferences();
  const w = chatStartWords[locale];
  return <li className="chat-item chat-greeting">
    <div className="chat-bubble from-staff"><p>{w.hello}</p></div>
    <div className="chat-quick">{w.questions.map(question => <button type="button" key={question} onClick={() => onPick(question)}>{question}</button>)}</div>
  </li>;
}

/**
 * While `active` (the chat is open) and the tab is visible, call `tick` every 8 s, or every 30 s after five
 * minutes without new messages. `tick` resolves true when something new arrived. Hidden tab or closed chat: no calls.
 */
export function useChatPoll(active: boolean, tick: () => Promise<boolean>) {
  const latest = useRef(tick);
  useEffect(() => { latest.current = tick; }, [tick]);
  useEffect(() => {
    if (!active) return;
    let stopped = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let lastActivity = Date.now();
    const schedule = (delay: number) => { clearTimeout(timer); timer = setTimeout(run, delay); };
    async function run() {
      if (stopped || document.visibilityState !== "visible") return;
      if (await latest.current().catch(() => false)) lastActivity = Date.now();
      if (!stopped && document.visibilityState === "visible") schedule(chatPollDelay(lastActivity, Date.now()));
    }
    const onVisibility = () => {
      if (document.visibilityState !== "visible") { clearTimeout(timer); return; }
      lastActivity = Date.now();
      void run();
    };
    schedule(CHAT_POLL_FAST_MS);
    document.addEventListener("visibilitychange", onVisibility);
    return () => { stopped = true; clearTimeout(timer); document.removeEventListener("visibilitychange", onVisibility); };
  }, [active]);
}
