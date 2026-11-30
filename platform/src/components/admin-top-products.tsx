"use client";

import { useCallback, useEffect, useState } from "react";
import { useSitePreferences } from "./site-preferences";
import { formatDate, formatMinor } from "@/lib/format";

type Placement = { id: string; kind: "PAID" | "PINNED"; rank: number | null; startsAt: string; endsAt: string | null; paidMinor: number; product: { id: string; name: string; slug: string; shop: { name: string } | null } };

const words = {
  uz: {
    title: "Top mahsulotlar", intro: "Tartib: avval pullik reklama (joylar soni sozlamalarda), keyin qo‘lda mahkamlanganlar (o‘rin bo‘yicha), keyin avtomatik reyting. Avtomatik reyting kuniga bir marta qayta hisoblanadi: 30 kunlik sotuv × 3 + log₂(1 + ko‘rishlar) + omborda bo‘lsa 2 + yangilik (60 kunda 2 dan 0 gacha).",
    paid: "Pullik reklama", pinned: "Qo‘lda mahkamlangan", none: "Hozircha yo‘q.", until: "gacha", noEnd: "muddatsiz", place: "o‘rin", paidSum: "to‘langan",
    cancelAd: "Bekor qilish va qolgan kunlarni qaytarish", unpin: "Olib tashlash", pin: "Mahkamlash", search: "Mahsulot qidirish", rank: "O‘rin (1 — eng yuqori)", ends: "Tugash sanasi (ixtiyoriy)",
    confirm: "Reklamani bekor qilasizmi? Ishlatilmagan kunlar puli do‘kon balansiga qaytadi.", refunded: (sum: string) => `Bekor qilindi. Qaytarildi: ${sum}`, done: "Saqlandi.", failed: "Bajarib bo‘lmadi."
  },
  ru: {
    title: "Топ товаров", intro: "Порядок: сначала платная реклама (число мест — в настройках), затем закреплённые вручную (по месту), затем автоматический рейтинг. Он пересчитывается раз в день: продажи за 30 дней × 3 + log₂(1 + просмотры) + 2, если в наличии + новизна (от 2 до 0 за 60 дней).",
    paid: "Платная реклама", pinned: "Закреплённые вручную", none: "Пока нет.", until: "до", noEnd: "без срока", place: "место", paidSum: "оплачено",
    cancelAd: "Отменить и вернуть оставшиеся дни", unpin: "Убрать", pin: "Закрепить", search: "Поиск товара", rank: "Место (1 — выше всех)", ends: "Дата окончания (необязательно)",
    confirm: "Отменить рекламу? Деньги за неиспользованные дни вернутся на баланс магазина.", refunded: (sum: string) => `Отменено. Возвращено: ${sum}`, done: "Сохранено.", failed: "Не удалось."
  },
  en: {
    title: "Top products", intro: "Order: paid ads first (the number of places is in the settings), then products pinned by hand (by place), then the automatic ranking. It is recomputed once a day: sales in 30 days × 3 + log₂(1 + views) + 2 if in stock + newness (2 down to 0 over 60 days).",
    paid: "Paid ads", pinned: "Pinned by hand", none: "None yet.", until: "until", noEnd: "no end", place: "place", paidSum: "paid",
    cancelAd: "Cancel and refund the remaining days", unpin: "Remove", pin: "Pin", search: "Search for a product", rank: "Place (1 is the top)", ends: "End date (optional)",
    confirm: "Cancel the ad? Money for the unused days goes back to the shop's balance.", refunded: (sum: string) => `Cancelled. Refunded: ${sum}`, done: "Saved.", failed: "Could not do that."
  }
} as const;

/** Staff see what is at the top and why, pin products by hand, and cancel paid ads with a refund. */
export function AdminTopProducts() {
  const { locale } = useSitePreferences();
  const w = words[locale];
  const [placements, setPlacements] = useState<Placement[] | null>(null);
  const [query, setQuery] = useState("");
  const [found, setFound] = useState<{ id: string; name: string }[]>([]);
  const [productId, setProductId] = useState("");
  const [rank, setRank] = useState("1");
  const [ends, setEnds] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);

  const load = useCallback(async (q = "") => {
    const response = await fetch(`/api/admin/promotions${q ? `?q=${encodeURIComponent(q)}` : ""}`).catch(() => null);
    const data = await response?.json().catch(() => null);
    if (!response?.ok) return;
    setPlacements(data.placements);
    if (q) setFound(data.products);
  }, []);
  useEffect(() => { void load(); }, [load]);
  useEffect(() => {
    if (query.trim().length < 2) { setFound([]); return; }
    const timer = window.setTimeout(() => void load(query.trim()), 300);
    return () => window.clearTimeout(timer);
  }, [query, load]);

  async function pin() {
    setBusy(true); setMessage(null);
    const response = await fetch("/api/admin/promotions", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ productId, rank: Number(rank) || 1, endsAt: ends ? new Date(`${ends}T23:59:59`).toISOString() : null }) }).catch(() => null);
    const data = await response?.json().catch(() => null);
    setBusy(false);
    setMessage(response?.ok ? { ok: true, text: w.done } : { ok: false, text: data?.error ?? w.failed });
    if (response?.ok) { setProductId(""); setQuery(""); void load(); }
  }
  async function end(placement: Placement) {
    if (placement.kind === "PAID" && !window.confirm(w.confirm)) return;
    setBusy(true); setMessage(null);
    const response = await fetch(`/api/admin/promotions/${placement.id}`, { method: "DELETE" }).catch(() => null);
    const data = await response?.json().catch(() => null);
    setBusy(false);
    setMessage(response?.ok ? { ok: true, text: placement.kind === "PAID" ? w.refunded(formatMinor(data.refundMinor ?? 0, "UZS", locale)) : w.done } : { ok: false, text: data?.error ?? w.failed });
    void load();
  }

  const list = (kind: "PAID" | "PINNED") => {
    const rows = (placements ?? []).filter(item => item.kind === kind);
    if (!rows.length) return <p className="small muted">{w.none}</p>;
    return <ul className="cab-group">{rows.map(item => <li key={item.id}><div className="cab-group-row is-static">
      <span className="cab-setting-text"><strong>{item.product.name}</strong><small>
        {kind === "PINNED" ? `${item.rank ?? "—"} ${w.place} · ` : `${item.product.shop?.name ?? ""} · ${w.paidSum} ${formatMinor(item.paidMinor, "UZS", locale)} · `}
        {item.endsAt ? `${formatDate(item.endsAt)} ${w.until}` : w.noEnd}
      </small></span>
      <button type="button" className={`button ${kind === "PAID" ? "danger" : "secondary"} small`} disabled={busy} onClick={() => void end(item)}>{kind === "PAID" ? w.cancelAd : w.unpin}</button>
    </div></li>)}</ul>;
  };

  return <section className="panel-card admin-top-products" aria-labelledby="atp-title">
    <h2 id="atp-title">{w.title}</h2>
    <p className="small muted">{w.intro}</p>
    <h3>{w.paid}</h3>{list("PAID")}
    <h3>{w.pinned}</h3>{list("PINNED")}
    <div className="form">
      <label className="field"><span>{w.search}</span><input value={query} onChange={event => { setQuery(event.target.value); setProductId(""); }} /></label>
      {found.length > 0 && !productId && <ul className="hl-options">{found.map(item => <li key={item.id}><button type="button" className="shop-chip" onClick={() => { setProductId(item.id); setQuery(item.name); }}>{item.name}</button></li>)}</ul>}
      <div className="form-row">
        <label className="field"><span>{w.rank}</span><input inputMode="numeric" value={rank} onChange={event => setRank(event.target.value.replace(/\D/g, ""))} /></label>
        <label className="field"><span>{w.ends}</span><input type="date" value={ends} onChange={event => setEnds(event.target.value)} /></label>
      </div>
      <button type="button" className="button" disabled={busy || !productId} onClick={() => void pin()}>{w.pin}</button>
    </div>
    {message && <p className={`notice ${message.ok ? "success" : "error"}`} role={message.ok ? "status" : "alert"}>{message.text}</p>}
  </section>;
}
