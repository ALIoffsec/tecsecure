"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { ServiceOrderButton } from "./service-order-button";
import { startServiceOrderMotion, type ButtonMotion } from "@/lib/button-motion";
import { DeliveryMap } from "@/components/delivery-map";
import { useSitePreferences } from "@/components/site-preferences";
import { UiIcon } from "@/components/ui-icon";
import { formatMinor } from "@/lib/format";
import { SERVICE_VISIT_SLOTS, MAX_VISIT_DAYS_AHEAD, serviceSlotLabel, servicePriceWarning, serviceTotalText, tashkentDay, type ServicePaymentMethod, type ServiceVisitSlot } from "@/lib/service-order-rules";
import { PromoCodeField, previewDiscountMinor, usePromoOffer } from "./first-purchase-promo";
import { clearServiceCart, serviceCartTotals, ServiceStartingPrice, setServiceQuantity, useServiceCart } from "./service-cart";

type PaymentCard = { number: string; holder: string; bank: string };
export type CatalogService = { id: string; name: string; priceMinor: number | null };
export type PlacedService = { reference: string; requestId: string };
/** What the shared checkout already asked, when only the services are left to send. */
export type ServiceDraft = { address: string; coords: [number, number] | null; visitDate: string; visitSlot: ServiceVisitSlot; phone: string; note: string; method: ServicePaymentMethod; key: string };

export const serviceCheckoutWords = {
  uz: {
    empty: "Xizmatlar savati bo‘sh", emptyHint: "Kerakli xizmatni tanlab, savatga qo‘shing.", toServices: "Xizmatlarga o‘tish",
    lines: "Tanlangan xizmatlar", remove: "Olib tashlash", decrease: "Kamaytirish", increase: "Ko‘paytirish",
    visitTitle: "Manzil va vaqt", address: "Manzil", addressPlaceholder: "Ko‘cha, uy, mo‘ljal", date: "Qulay sana", slot: "Vaqt oralig‘i",
    contactTitle: "Aloqa", phone: "Telefon", note: "Izoh (ixtiyoriy)", notePlaceholder: "Masalan: 4 ta kamera kerak, 2-qavat",
    payTitle: "To‘lov", cash: "Naqd", cashHint: "Mutaxassis kelganda to‘laysiz", card: "Karta o‘tkazmasi", cardHint: "Kartaga o‘tkazasiz, xodim tasdiqlaydi", cardOff: "Karta hali sozlanmagan",
    cardTo: "O‘tkazma uchun karta", copy: "Nusxa olish", copied: "Nusxa olindi", payme: "Payme orqali xizmat to‘lovi tez orada qo‘shiladi.",
    withProducts: "Xizmatlar uchun to‘lov", withProductsHint: "Mahsulotlardan alohida to‘lanadi: narx boshlang‘ich, yakuniysi ko‘rikdan keyin aniqlanadi.", visitWithProducts: "Mutaxassis qachon kelsin?", serviceRow: "Xizmatlar (boshlang‘ich)", dateNeeded: "Tashrif sanasini bugundan boshlab 60 kun ichida tanlang.", addressNeeded: "Mutaxassis borishi uchun manzilni yozing.", phoneNeeded: "Telefon raqamini mamlakat kodi bilan to‘liq kiriting.", consentNeeded: "Xizmat narxi boshlang‘ich ekaniga rozilik bering.",
    total: "Jami (boshlang‘ich)", plusQuote: "Narxi kelishiladigan xizmatlar jamiga kirmagan",
    consent: "Roziman: ko‘rsatilgan narx boshlang‘ich, yakuniy narx ko‘rikdan keyin o‘zgarishi mumkin.",
    submit: "Buyurtma berish", sending: "Yuborilmoqda…", signIn: "Buyurtma berish uchun hisobingizga kiring.", signInButton: "Hisobga kirish",
    staff: "Xodim hisobi bilan mijoz buyurtmasi berib bo‘lmaydi.", failed: "Buyurtmani yuborib bo‘lmadi.",
    done: "Buyurtma qabul qilindi", doneHint: "Mutaxassis siz bilan bog‘lanib, tashrif vaqtini tasdiqlaydi.", openRequest: "Arizani ko‘rish", reference: "Raqam"
  },
  ru: {
    empty: "Корзина услуг пуста", emptyHint: "Выберите нужную услугу и добавьте её в корзину.", toServices: "К услугам",
    lines: "Выбранные услуги", remove: "Удалить", decrease: "Уменьшить", increase: "Увеличить",
    visitTitle: "Адрес и время", address: "Адрес", addressPlaceholder: "Улица, дом, ориентир", date: "Удобная дата", slot: "Время",
    contactTitle: "Связь", phone: "Телефон", note: "Комментарий (необязательно)", notePlaceholder: "Например: нужно 4 камеры, 2-й этаж",
    payTitle: "Оплата", cash: "Наличными", cashHint: "Оплата специалисту при визите", card: "Перевод на карту", cardHint: "Переводите на карту, сотрудник подтвердит", cardOff: "Карта ещё не настроена",
    cardTo: "Карта для перевода", copy: "Копировать", copied: "Скопировано", payme: "Оплата услуг через Payme скоро появится.",
    withProducts: "Оплата услуг", withProductsHint: "Оплачивается отдельно от товаров: цена начальная, итоговая станет известна после осмотра.", visitWithProducts: "Когда приехать специалисту?", serviceRow: "Услуги (начальная цена)", dateNeeded: "Выберите дату визита в пределах 60 дней от сегодня.", addressNeeded: "Укажите адрес, куда приехать специалисту.", phoneNeeded: "Введите номер телефона полностью, с кодом страны.", consentNeeded: "Подтвердите, что цена услуги начальная.",
    total: "Итого (начальная)", plusQuote: "Услуги с договорной ценой не входят в итог",
    consent: "Согласен(на): указана начальная цена, итоговая может измениться после осмотра.",
    submit: "Оформить заказ", sending: "Отправляем…", signIn: "Чтобы оформить заказ, войдите в аккаунт.", signInButton: "Войти",
    staff: "С аккаунта сотрудника нельзя оформить заказ клиента.", failed: "Не удалось отправить заказ.",
    done: "Заказ принят", doneHint: "Специалист свяжется с вами и подтвердит время визита.", openRequest: "Открыть заявку", reference: "Номер"
  },
  en: {
    empty: "Your services cart is empty", emptyHint: "Choose a service and add it to the cart.", toServices: "Go to services",
    lines: "Chosen services", remove: "Remove", decrease: "Decrease", increase: "Increase",
    visitTitle: "Address and time", address: "Address", addressPlaceholder: "Street, building, landmark", date: "Preferred date", slot: "Time window",
    contactTitle: "Contact", phone: "Phone", note: "Note (optional)", notePlaceholder: "For example: 4 cameras, 2nd floor",
    payTitle: "Payment", cash: "Cash", cashHint: "Pay the specialist on the visit", card: "Card transfer", cardHint: "Transfer to our card, staff confirm it", cardOff: "The card is not set up yet",
    cardTo: "Card for the transfer", copy: "Copy", copied: "Copied", payme: "Paying for services with Payme is coming soon.",
    withProducts: "Paying for services", withProductsHint: "Paid separately from the products: the price is a starting one, the final price is known after the visit.", visitWithProducts: "When should the specialist come?", serviceRow: "Services (starting price)", dateNeeded: "Choose a visit date within 60 days from today.", addressNeeded: "Enter the address for the specialist’s visit.", phoneNeeded: "Enter the full phone number with the country code.", consentNeeded: "Confirm that the service price is a starting price.",
    total: "Total (starting)", plusQuote: "Services with an agreed price are not in the total",
    consent: "I agree: the price shown is a starting price and the final price may change after the visit.",
    submit: "Place order", sending: "Sending…", signIn: "Sign in to place an order.", signInButton: "Sign in",
    staff: "A staff account cannot place a customer order.", failed: "Could not send the order.",
    done: "Order received", doneHint: "A specialist will contact you to confirm the visit time.", openRequest: "View the request", reference: "Number"
  }
} as const;

export function newKey() {
  try { return crypto.randomUUID(); } catch { return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}`; }
}

/** The services in the cart, with their quantities. */
export function ServiceLines() {
  const { locale } = useSitePreferences();
  const w = serviceCheckoutWords[locale];
  const lines = useServiceCart();
  const { count } = serviceCartTotals(lines);
  return <section className="panel-card">
    <h2>{w.lines} ({count})</h2>
    {lines.map((line) => <div className="shop-line service-line" key={line.serviceId}>
      <div>
        <Link href={`/services/${line.slug}`}>{line.name}</Link>
        <div className="shop-line-price"><ServiceStartingPrice priceMinor={line.priceMinor} /></div>
      </div>
      <div className="shop-line-tools">
      <div className="shop-qty">
        <button type="button" onClick={() => setServiceQuantity(line.serviceId, line.quantity - 1)} aria-label={`${w.decrease}: ${line.name}`}>−</button>
        <span aria-live="polite">{line.quantity}</span>
        <button type="button" onClick={() => setServiceQuantity(line.serviceId, line.quantity + 1)} aria-label={`${w.increase}: ${line.name}`}>+</button>
      </div>
      <button type="button" className="small cart-remove" onClick={() => setServiceQuantity(line.serviceId, 0)}>{w.remove}</button>
      </div>
    </div>)}
  </section>;
}

/** The day and the time window of the visit. */
export function ServiceWhen({ visitDate, visitSlot, onDate, onSlot }: { visitDate: string; visitSlot: ServiceVisitSlot; onDate: (day: string) => void; onSlot: (slot: ServiceVisitSlot) => void }) {
  const { locale } = useSitePreferences();
  const w = serviceCheckoutWords[locale];
  const today = useMemo(() => tashkentDay(new Date()), []);
  const lastDay = useMemo(() => tashkentDay(new Date(Date.now() + MAX_VISIT_DAYS_AHEAD * 86_400_000)), []);
  return <div className="shop-field-row">
    <label className="shop-field"><span>{w.date}</span><input type="date" required min={today} max={lastDay} value={visitDate} onChange={(event) => onDate(event.target.value)} /></label>
    <label className="shop-field"><span>{w.slot}</span>
      <select value={visitSlot} onChange={(event) => onSlot(event.target.value as ServiceVisitSlot)}>
        {SERVICE_VISIT_SLOTS.map((slot) => <option key={slot} value={slot}>{serviceSlotLabel[slot]}</option>)}
      </select>
    </label>
  </div>;
}

/** How the services are paid: cash on the visit or a card transfer. */
export function ServicePayment({ method, onChange, paymentCard }: { method: ServicePaymentMethod; onChange: (method: ServicePaymentMethod) => void; paymentCard: PaymentCard | null }) {
  const { locale } = useSitePreferences();
  const w = serviceCheckoutWords[locale];
  const [copied, setCopied] = useState(false);
  return <>
    <div className="service-pay-options" role="radiogroup" aria-label={w.payTitle}>
      <label className={`service-pay-option${method === "CASH" ? " is-active" : ""}`}>
        <input type="radio" name="servicePaymentMethod" value="CASH" checked={method === "CASH"} onChange={() => onChange("CASH")} />
        <span><strong>{w.cash}</strong><small>{w.cashHint}</small></span>
      </label>
      <label className={`service-pay-option${method === "CARD" ? " is-active" : ""}${!paymentCard ? " is-disabled" : ""}`}>
        <input type="radio" name="servicePaymentMethod" value="CARD" disabled={!paymentCard} checked={method === "CARD"} onChange={() => onChange("CARD")} />
        <span><strong>{w.card}</strong><small>{paymentCard ? w.cardHint : w.cardOff}</small></span>
      </label>
    </div>
    {method === "CARD" && paymentCard && <div className="service-card-details">
      <span className="small muted">{w.cardTo}</span>
      <strong>{paymentCard.number}</strong>
      {(paymentCard.holder || paymentCard.bank) && <span className="small">{[paymentCard.holder, paymentCard.bank].filter(Boolean).join(" · ")}</span>}
      <button type="button" className="button secondary small" onClick={() => { void navigator.clipboard?.writeText(paymentCard.number.replace(/\s/g, "")).then(() => setCopied(true)).catch(() => null); }}>{copied ? w.copied : w.copy}</button>
    </div>}
    <p className="small muted">{w.payme}</p>
  </>;
}

export function ServiceConsent({ agreed, onChange }: { agreed: boolean; onChange: (agreed: boolean) => void }) {
  const { locale } = useSitePreferences();
  const w = serviceCheckoutWords[locale];
  return <label className="checkline service-consent"><input type="checkbox" required checked={agreed} onChange={(event) => onChange(event.target.checked)} /> {w.consent}</label>;
}

/** Checkout for a cart with services only. With products too, cart-checkout.tsx asks for both on one form. */
export function ServiceCheckout({ canOrder, signedIn, defaultPhone, paymentCard, draft = null, onPlaced }: {
  canOrder: boolean;
  signedIn: boolean;
  defaultPhone: string;
  paymentCard: PaymentCard | null;
  draft?: ServiceDraft | null;
  onPlaced: (order: PlacedService) => void;
}) {
  const { locale } = useSitePreferences();
  const w = serviceCheckoutWords[locale];
  const lines = useServiceCart();
  const { totalMinor, unpriced } = serviceCartTotals(lines);
  const [address, setAddress] = useState(draft?.address ?? "");
  /** What the map last wrote into the address, so a new point replaces only that and never the customer's words. */
  const filled = useRef("");
  const [coords, setCoords] = useState<[number, number] | null>(draft?.coords ?? null);
  const [visitDate, setVisitDate] = useState(draft?.visitDate ?? "");
  const [visitSlot, setVisitSlot] = useState<ServiceVisitSlot>(draft?.visitSlot ?? "09-12");
  const [phone, setPhone] = useState(draft?.phone || defaultPhone);
  const [note, setNote] = useState(draft?.note ?? "");
  const [method, setMethod] = useState<ServicePaymentMethod>(draft?.method ?? "CASH");
  const [agreed, setAgreed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  // The same key as the first try, so a request that did arrive is not ordered twice.
  const [key, setKey] = useState(draft?.key ?? "");
  const orderButton = useRef<HTMLButtonElement>(null);
  const animation = useRef<ButtonMotion | null>(null);
  const [promoCode, setPromoCode] = useState("");
  const promoOffer = usePromoOffer();
  const discountMinor = promoCode && promoOffer ? previewDiscountMinor(totalMinor, promoOffer) : 0;

  useEffect(() => { setKey(current => current || newKey()); }, []);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy || !canOrder || !agreed) return;
    setBusy(true); setError("");
    try {
      if (orderButton.current) animation.current = startServiceOrderMotion(orderButton.current);
      const response = await fetch("/api/service-orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          lines: lines.map((line) => ({ serviceId: line.serviceId, quantity: line.quantity })),
          address, latitude: coords?.[0] ?? null, longitude: coords?.[1] ?? null,
          visitDate, visitSlot, phone, note, paymentMethod: method, acceptTerms: agreed, idempotencyKey: key, promoCode
        })
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) {
        if (result.code === "PROMO_REFUSED") setPromoCode("");
        throw new Error(typeof result.error === "string" ? result.error : w.failed);
      }
      await animation.current?.complete();
      onPlaced({ reference: result.order.request.reference, requestId: result.order.request.id });
      clearServiceCart();
    } catch (issue) {
      setError(issue instanceof Error ? issue.message : w.failed);
    } finally {
      animation.current?.cancel();
      animation.current = null;
      setBusy(false);
    }
  }

  return <form className="service-checkout" onSubmit={submit}>
    {!canOrder && <div className="shop-price-notice">
      <p>{signedIn ? w.staff : w.signIn}</p>
      {!signedIn && <Link className="button" href="/login?next=%2Fcart">{w.signInButton}</Link>}
    </div>}
    <p className="service-warning" role="note"><UiIcon name="alert" size={18} /> {servicePriceWarning[locale]}</p>

    <ServiceLines />

    <section className="panel-card stack">
      <h2>{w.visitTitle}</h2>
      <DeliveryMap value={coords} address={address} onChange={(point, found, place) => {
        setCoords(point);
        const text = found ?? (place && `${place.label}, `);
        if (!text) return;
        const last = filled.current;
        filled.current = text;
        setAddress(current => !current.trim() || (last && current.startsWith(last)) ? text + current.slice(last.length) : found ?? current);
      }} />
      <label className="shop-field"><span>{w.address}</span><input required minLength={5} maxLength={500} value={address} placeholder={w.addressPlaceholder} onChange={(event) => setAddress(event.target.value)} autoComplete="street-address" /></label>
      <ServiceWhen visitDate={visitDate} visitSlot={visitSlot} onDate={setVisitDate} onSlot={setVisitSlot} />
    </section>

    <section className="panel-card stack">
      <h2>{w.contactTitle}</h2>
      <label className="shop-field"><span>{w.phone}</span><input type="tel" required inputMode="tel" maxLength={30} value={phone} onChange={(event) => setPhone(event.target.value)} autoComplete="tel" placeholder="+998 90 123 45 67" /></label>
      <label className="shop-field"><span>{w.note}</span><textarea maxLength={1000} value={note} placeholder={w.notePlaceholder} onChange={(event) => setNote(event.target.value)} /></label>
    </section>

    <section className="panel-card stack">
      <h2>{w.payTitle}</h2>
      <ServicePayment method={method} onChange={setMethod} paymentCard={paymentCard} />
    </section>

    <section className="panel-card stack service-checkout-total">
      {canOrder && <PromoCodeField scope="SERVICE" totalMinor={totalMinor} value={promoCode} onChange={setPromoCode} />}
      {discountMinor > 0 && <p>{promoCode}: −{formatMinor(discountMinor, "UZS", locale)}</p>}
      <p><strong>{w.total}:</strong> {serviceTotalText(totalMinor - discountMinor, unpriced, locale)}</p>
      {unpriced && totalMinor > 0 && <p className="small muted">{w.plusQuote}</p>}
      <ServiceConsent agreed={agreed} onChange={setAgreed} />
      {error && <p className="form-error" role="alert">{error}</p>}
      <ServiceOrderButton ref={orderButton} busy={busy} disabled={busy || !canOrder || !agreed || !key} label={w.submit} pending={w.sending} success={w.done} />
    </section>
  </form>;
}
