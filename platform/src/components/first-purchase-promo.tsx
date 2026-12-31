"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useState } from "react";
import { SiteDialog } from "./site-dialog";
import { useSitePreferences } from "./site-preferences";
import { formatMinor } from "@/lib/format";
import { staticPictures } from "@/lib/theme-picture-files";
import type { PromoScope } from "@/lib/promo-rules";

export type PromoOffer = {
  enabled: boolean;
  visible: boolean;
  signedIn: boolean;
  code: string;
  percent: number;
  maxMinor: number;
  scopes: Record<PromoScope, boolean>;
  eligible: boolean | null;
  needsPhone: boolean;
};

let cached: Promise<PromoOffer | null> | null = null;

/** The offer for this visitor, fetched once per page load. */
export function usePromoOffer(): PromoOffer | null {
  const [offer, setOffer] = useState<PromoOffer | null>(null);
  useEffect(() => {
    let alive = true;
    cached ??= fetch("/api/promo/first-purchase", { cache: "no-store" }).then((response) => response.ok ? response.json() as Promise<PromoOffer> : null).catch(() => null);
    void cached.then((value) => { if (alive) setOffer(value); });
    return () => { alive = false; };
  }, []);
  return offer;
}

const words = {
  uz: {
    title: (percent: number, max: string) => `Birinchi xaridga ${percent}% chegirma — ${max}gacha`,
    hint: "Mahsulot, xizmat yoki ta’lim — birinchi xaridingizda promokodni kiriting.",
    first: "Birinchi xaridingizga", upTo: (max: string) => `${max}gacha.`,
    copy: "Nusxa olish", copied: "Nusxa olindi", details: "Shartlari", close: "Yopish", termsTitle: "Chegirma shartlari",
    terms: (percent: number, max: string) => [
      `Chegirma ${percent}%, lekin ${max}dan oshmaydi.`,
      "Faqat birinchi xarid uchun: avval to‘langan yoki to‘lov kutilayotgan buyurtmangiz bo‘lmasligi kerak.",
      "Bir kishiga bir marta: hisob va tasdiqlangan telefon raqami bo‘yicha.",
      "Promokoddan foydalanish uchun hisobga kiring va telefon raqamingizni tasdiqlang.",
      "Boshqa aksiyalar bilan qo‘shilmaydi.",
      "Buyurtma to‘lanmasdan bekor qilinsa, promokod qaytadi."
    ]
  },
  ru: {
    title: (percent: number, max: string) => `Скидка ${percent}% на первую покупку — до ${max}`,
    hint: "Товары, услуги или обучение — введите промокод при первой покупке.",
    first: "На первую покупку", upTo: (max: string) => `До ${max}.`,
    copy: "Копировать", copied: "Скопировано", details: "Условия", close: "Закрыть", termsTitle: "Условия скидки",
    terms: (percent: number, max: string) => [
      `Скидка ${percent}%, но не больше ${max}.`,
      "Только на первую покупку: у вас не должно быть оплаченных заказов или заказов, ожидающих оплаты.",
      "Один раз на человека: по аккаунту и подтверждённому номеру телефона.",
      "Чтобы использовать промокод, войдите в аккаунт и подтвердите телефон.",
      "Не суммируется с другими акциями.",
      "Если заказ отменён до оплаты, промокод возвращается."
    ]
  },
  en: {
    title: (percent: number, max: string) => `${percent}% off your first purchase — up to ${max}`,
    hint: "Products, services or learning: enter the code on your first purchase.",
    first: "On your first purchase", upTo: (max: string) => `Up to ${max}.`,
    copy: "Copy", copied: "Copied", details: "Terms", close: "Close", termsTitle: "Discount terms",
    terms: (percent: number, max: string) => [
      `${percent}% off, but no more than ${max}.`,
      "First purchase only: you have no paid order and no order waiting for payment.",
      "Once per person: by account and verified phone number.",
      "Sign in and verify your phone to use the code.",
      "Cannot be combined with other offers.",
      "If an order is cancelled before it is paid, the code comes back."
    ]
  }
} as const;

/** The terms dialog, opened from the card and from the checkouts. */
export function PromoTerms({ offer, onClose }: { offer: Pick<PromoOffer, "percent" | "maxMinor">; onClose: () => void }) {
  const { locale } = useSitePreferences();
  const w = words[locale];
  const max = formatMinor(offer.maxMinor, "UZS", locale);
  return <SiteDialog title={w.termsTitle} className="promo-terms-dialog" onClose={onClose}>
    <ul className="promo-terms">{w.terms(offer.percent, max).map((line) => <li key={line}>{line}</li>)}</ul>
    <button type="button" className="button secondary" onClick={onClose}>{w.close}</button>
  </SiteDialog>;
}

/**
 * The coupon at the top of the home and services pages: the paper part with the percent and the terms link,
 * and the yellow stub with the code. The whole stub copies the code. Hidden for buyers, staff and when off.
 */
export function FirstPurchasePromo({ picture = false }: { /** A site theme: the wide card with a gift and one line on how the code works. */ picture?: boolean } = {}) {
  const { locale } = useSitePreferences();
  const w = words[locale];
  const offer = usePromoOffer();
  const [copied, setCopied] = useState(false);
  const [terms, setTerms] = useState(false);
  if (!offer?.enabled || !offer.visible) return null;
  const max = formatMinor(offer.maxMinor, "UZS", locale);
  return <section className={`promo-coupon${picture ? " is-wide" : ""}`} aria-label={w.title(offer.percent, max)}>
    <div className="promo-coupon-off" aria-hidden="true">−{offer.percent}%</div>
    <div className="promo-coupon-what">
      <strong>{w.first}</strong>
      {picture && <p>{w.hint}</p>}
      <small>{w.upTo(max)} <button type="button" onClick={() => setTerms(true)}>{w.details}</button></small>
    </div>
    <button type="button" className="promo-coupon-stub" aria-label={`${w.copy}: ${offer.code}`} onClick={() => { void navigator.clipboard?.writeText(offer.code).then(() => setCopied(true)).catch(() => null); }}>
      <b>{offer.code}</b><small aria-live="polite">{copied ? w.copied : w.copy}</small>
    </button>
    {picture && <span className="promo-coupon-picture" aria-hidden="true"><Image {...staticPictures.gift} alt="" sizes="(max-width: 640px) 34vw, 240px" /></span>}
    {terms && <PromoTerms offer={offer} onClose={() => setTerms(false)} />}
  </section>;
}

const fieldWords = {
  uz: { label: "Promokod", apply: "Qo‘llash", remove: "Olib tashlash", applied: (sum: string) => `Chegirma: −${sum}`, suggest: (code: string) => `Birinchi xaridingiz: ${code} promokodini qo‘llang`, signIn: "Promokod uchun hisobga kiring", phone: "Promokod uchun telefon raqamingizni tasdiqlang", verifyPhone: "Telefonni tasdiqlash", wrong: "Promokod noto‘g‘ri", notFirst: "Promokod faqat birinchi xarid uchun", terms: "Shartlar", final: "Yakuniy summa buyurtma berilganda serverda tekshiriladi." },
  ru: { label: "Промокод", apply: "Применить", remove: "Убрать", applied: (sum: string) => `Скидка: −${sum}`, suggest: (code: string) => `Ваша первая покупка: примените промокод ${code}`, signIn: "Войдите, чтобы применить промокод", phone: "Подтвердите телефон, чтобы применить промокод", verifyPhone: "Подтвердить телефон", wrong: "Неверный промокод", notFirst: "Промокод только для первой покупки", terms: "Условия", final: "Итоговая сумма проверяется на сервере при оформлении." },
  en: { label: "Promo code", apply: "Apply", remove: "Remove", applied: (sum: string) => `Discount: −${sum}`, suggest: (code: string) => `Your first purchase: apply the code ${code}`, signIn: "Sign in to use a promo code", phone: "Verify your phone to use a promo code", verifyPhone: "Verify phone", wrong: "Wrong promo code", notFirst: "The code is for a first purchase only", terms: "Terms", final: "The final sum is checked on the server when you order." }
} as const;

/** The same sum the server works out: min(total × percent, max) in whole so'm. Only for display. */
export function previewDiscountMinor(totalMinor: number, offer: Pick<PromoOffer, "percent" | "maxMinor">): number {
  if (!Number.isSafeInteger(totalMinor) || totalMinor <= 0) return 0;
  const raw = Math.round((totalMinor * offer.percent) / 100 / 100) * 100;
  return Math.max(0, Math.min(raw, offer.maxMinor, Math.floor(totalMinor / 100) * 100));
}

/**
 * The promo field at checkout. A first-time buyer gets the code offered with one tap. `value` is the code that
 * will be sent (empty when none); the server decides whether it applies.
 */
export function PromoCodeField({ scope, totalMinor, value, onChange, discountLabel }: {
  scope: PromoScope;
  totalMinor: number | null;
  value: string;
  onChange: (code: string) => void;
  /** How the discount reads (e.g. in TEC); defaults to so'm from totalMinor. */
  discountLabel?: string;
}) {
  const { locale } = useSitePreferences();
  const w = fieldWords[locale];
  const offer = usePromoOffer();
  const [draft, setDraft] = useState("");
  const [error, setError] = useState("");
  const [terms, setTerms] = useState(false);
  if (!offer?.enabled || !offer.scopes[scope]) return null;
  const discount = totalMinor !== null ? previewDiscountMinor(totalMinor, offer) : 0;
  const label = discountLabel ?? formatMinor(discount, "UZS", locale);

  function apply(code: string) {
    const normalized = code.trim().toUpperCase().replace(/\s+/g, "");
    if (!normalized) return;
    if (!offer) return;
    if (normalized !== offer.code) { setError(w.wrong); return; }
    if (offer.eligible === false) { setError(w.notFirst); return; }
    setError("");
    onChange(normalized);
  }

  return <div className="promo-field">
    {value ? <p className="promo-field-applied" role="status">
      <strong>{value}</strong> · {w.applied(label)}
      <button type="button" className="text-link" onClick={() => onChange("")}>{w.remove}</button>
    </p> : <>
      {offer.eligible && !offer.needsPhone && <button type="button" className="promo-suggest" onClick={() => apply(offer.code)}>{w.suggest(offer.code)}</button>}
      <div className="promo-field-row">
        <label className="shop-field"><span>{w.label}</span><input value={draft} maxLength={24} autoCapitalize="characters" onChange={(event) => setDraft(event.target.value)} /></label>
        <button type="button" className="button secondary" disabled={!draft.trim() || !offer.signedIn || offer.needsPhone} onClick={() => apply(draft)}>{w.apply}</button>
      </div>
    </>}
    {!offer.signedIn && <p className="small muted">{w.signIn}</p>}
    {offer.needsPhone && <p className="small muted">{w.phone} · <Link href="/portal/settings">{w.verifyPhone}</Link></p>}
    {error && <p className="form-error" role="alert">{error}</p>}
    <p className="small muted">{w.final} <button type="button" className="text-link" onClick={() => setTerms(true)}>{w.terms}</button></p>
    {terms && <PromoTerms offer={offer} onClose={() => setTerms(false)} />}
  </div>;
}
