"use client";

import Link from "next/link";
import { useSitePreferences } from "./site-preferences";
import { tecStorePath } from "@/lib/tec-pricing";

const words = {
  uz: {
    buy: "TEC sotib olish", short: (n: number, have: number) => `Yana ${n} TEC kerak. Balansingiz: ${have} TEC.`,
    title: "Imtihonga ikki yo‘l bor", studied: "O‘qib topshirish", studiedText: "Modul va laboratoriyalarni tugatasiz, bilet arzonroq bo‘ladi.", study: "O‘qishni davom ettirish",
    solo: "Modulsiz topshirish", soloText: "Bilimingizga ishonsangiz, hoziroq boshlaysiz. Bilet qimmatroq: imtihon alohida olinadi.", start: (n: number) => `${n} TEC evaziga boshlash`, free: "Boshlash", starting: "Boshlanmoqda…"
  },
  ru: {
    buy: "Купить TEC", short: (n: number, have: number) => `Не хватает ${n} TEC. Ваш баланс: ${have} TEC.`,
    title: "Два пути к экзамену", studied: "Сдать после обучения", studiedText: "Вы проходите модули и лаборатории, и билет стоит дешевле.", study: "Продолжить обучение",
    solo: "Сдать без модулей", soloText: "Если уверены в своих знаниях, начните сразу. Билет дороже: экзамен берётся отдельно.", start: (n: number) => `Начать за ${n} TEC`, free: "Начать", starting: "Запускаем…"
  },
  en: {
    buy: "Buy TEC", short: (n: number, have: number) => `${n} more TEC needed. Your balance: ${have} TEC.`,
    title: "Two ways to take the exam", studied: "Study, then take it", studiedText: "You finish the modules and labs, and the ticket costs less.", study: "Continue studying",
    solo: "Take it without the modules", soloText: "If you are sure of your skills, start right now. The ticket costs more because the exam is taken on its own.", start: (n: number) => `Start for ${n} TEC`, free: "Start", starting: "Starting…"
  }
} as const;

/** In place of a buy button when TEC runs short: says how much is missing and leads to the store, which leads back. */
export function TecShort({ need, have, next }: { need: number; have: number; next: string }) {
  const { locale } = useSitePreferences();
  const w = words[locale];
  return <span className="tec-short">
    <Link className="button" href={tecStorePath(need, next)}>{w.buy}</Link>
    <small>{w.short(need - have, have)}</small>
  </span>;
}

/** The start button of a paid exam, or the way to buy the missing TEC. */
export function ExamStart({ price, tec, next, busy, onStart }: { price: number; tec: number; next: string; busy: boolean; onStart: () => void }) {
  const { locale } = useSitePreferences();
  const w = words[locale];
  if (tec < price) return <TecShort need={price} have={tec} next={next} />;
  return <button type="button" className="button" disabled={busy} aria-busy={busy} onClick={onStart}>{busy ? w.starting : price > 0 ? w.start(price) : w.free}</button>;
}

/** For someone who has not finished the modules and labs: study first at the normal price, or the dearer ticket now. */
export function ExamTicketChoice({ price, soloPrice, tec, studyHref, next, busy, onStart }: { price: number; soloPrice: number; tec: number; studyHref: string; next: string; busy: boolean; onStart: () => void }) {
  const { locale } = useSitePreferences();
  const w = words[locale];
  return <section className="exam-tickets" aria-labelledby="exam-tickets-title">
    <h2 id="exam-tickets-title">{w.title}</h2>
    <div className="exam-ticket">
      <h3>{w.studied}</h3><strong className="exam-ticket-price">{price} TEC</strong><p>{w.studiedText}</p>
      <Link className="button secondary" href={studyHref}>{w.study}</Link>
    </div>
    <div className="exam-ticket">
      <h3>{w.solo}</h3><strong className="exam-ticket-price">{soloPrice} TEC</strong><p>{w.soloText}</p>
      <ExamStart price={soloPrice} tec={tec} next={next} busy={busy} onStart={onStart} />
    </div>
  </section>;
}
