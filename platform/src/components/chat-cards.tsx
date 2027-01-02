"use client";

import { useEffect, useState } from "react";
import { CurrencyPrice } from "./currency-context";
import { LearningCardArt, hasLearningCardArt } from "./learning-card-art";
import { useSitePreferences } from "./site-preferences";
import { ThemeDrawing } from "./site-theme/drawings";
import { UiIcon } from "./ui-icon";
import type { ChatCard, ChatCardLink, ChatCardPicture } from "@/lib/chat-cards";

const words = {
  uz: { from: "dan", request: "Narx kelishiladi", open: "Ko‘rish" },
  ru: { from: "от", request: "Цена договорная", open: "Открыть" },
  en: { from: "from", request: "Price agreed", open: "Open" }
} as const;

// One answer is asked for once, however many times the chat draws itself again.
const asked = new Map<string, Promise<ChatCard[]>>();
function loadCards(query: string): Promise<ChatCard[]> {
  const known = asked.get(query);
  if (known) return known;
  const answer = fetch(`/api/chat/cards?${query}`).then(async response => {
    if (!response.ok) throw new Error(String(response.status));
    return ((await response.json()) as { cards: ChatCard[] }).cards;
  });
  asked.set(query, answer);
  answer.catch(() => asked.delete(query));
  return answer;
}

function Picture({ picture }: { picture: ChatCardPicture }) {
  if ("imageId" in picture) return <img src={`/api/media/${picture.imageId}?w=320`} alt="" decoding="async" />;
  if ("src" in picture) return <img src={picture.src} alt="" decoding="async" />;
  if ("drawing" in picture) return <ThemeDrawing kind={picture.drawing} />;
  if ("art" in picture) return hasLearningCardArt(picture.art.slug, picture.art.kind) ? <LearningCardArt {...picture.art} title="" /> : <UiIcon name="clipboard" size={30} />;
  return <UiIcon name={picture.icon === "toolbox" ? "toolbox" : "clipboard"} size={30} />;
}

/** The pages a message points at, each with its picture, name and price. The name stands there before the rest arrives. */
export function ChatCards({ links }: { links: ChatCardLink[] }) {
  const { locale } = useSitePreferences();
  const w = words[locale];
  const query = [...links.map(link => `path=${encodeURIComponent(link.path)}`), `locale=${locale}`].join("&");
  const [loaded, setLoaded] = useState<{ query: string; cards: ChatCard[] } | null>(null);
  useEffect(() => {
    let current = true;
    loadCards(query).catch(() => []).then(cards => { if (current) setLoaded({ query, cards }); });
    return () => { current = false; };
  }, [query]);
  const ready = loaded?.query === query;
  return <ul className="chat-cards">{links.map(link => {
    const card = loaded?.cards.find(item => item.path === link.path);
    const service = card?.from;
    const priced = card && card.priceMinor !== null && card.currency;
    return <li key={link.path}><a className="chat-card" href={card?.href ?? link.path}>
      <span className={`chat-card-art${card && "art" in card.picture ? " is-art" : ""}`} aria-hidden="true">{card ? <Picture picture={card.picture} /> : ready ? <UiIcon name="clipboard" size={30} /> : null}</span>
      <span className="chat-card-text">
        <strong>{card?.title || link.label || link.path}</strong>
        {card?.note && <small>{card.note}</small>}
        {priced ? <span className="chat-card-price">{service && locale !== "uz" ? `${w.from} ` : ""}<CurrencyPrice amountMinor={card.priceMinor!} currency={card.currency!} />{service && locale === "uz" ? ` ${w.from}` : ""}</span>
          : card && (service || card.path.startsWith("/products/")) ? <span className="chat-card-price">{w.request}</span>
          : <span className="chat-card-price">{w.open}</span>}
      </span>
    </a></li>;
  })}</ul>;
}
