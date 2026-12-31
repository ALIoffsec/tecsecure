"use client";

import Link from "next/link";
import { useSyncExternalStore } from "react";
import { useCart } from "./cart";
import { useSitePreferences } from "./site-preferences";
import { breakBeforeCurrency, formatMinor } from "@/lib/format";
import { MAX_SERVICE_LINES, MAX_SERVICE_QUANTITY, serviceCartTotals, serviceTotalText } from "@/lib/service-order-rules";

/** A service in the cart. Stored under its own key, as it becomes a visit and not a delivery; the cart page shows both. */
export type ServiceCartLine = { serviceId: string; name: string; slug: string; priceMinor: number | null; quantity: number };

const KEY = "tecsecure-service-cart-v1";
const EVENT = "tecsecure-service-cart-change";
let cachedRaw: string | null = null;
let cachedValue: ServiceCartLine[] = [];
const empty: ServiceCartLine[] = [];

function parse(raw: string | null): ServiceCartLine[] {
  if (!raw) return [];
  try {
    const data = JSON.parse(raw);
    if (!Array.isArray(data)) return [];
    return data
      .filter((l) => l && typeof l.serviceId === "string" && typeof l.name === "string" && typeof l.slug === "string" && Number.isInteger(l.quantity) && l.quantity > 0)
      .slice(0, MAX_SERVICE_LINES)
      .map((l) => ({ serviceId: l.serviceId, name: l.name, slug: l.slug, priceMinor: Number.isInteger(l.priceMinor) ? l.priceMinor : null, quantity: Math.min(l.quantity, MAX_SERVICE_QUANTITY) }));
  } catch {
    return [];
  }
}

function snapshot(): ServiceCartLine[] {
  let raw: string | null = null;
  try { raw = window.localStorage.getItem(KEY); } catch { raw = null; }
  if (raw !== cachedRaw) {
    cachedRaw = raw;
    cachedValue = parse(raw);
  }
  return cachedValue;
}

function write(lines: ServiceCartLine[]) {
  try { window.localStorage.setItem(KEY, JSON.stringify(lines)); } catch { /* private mode: the cart lives only on this page */ }
  window.dispatchEvent(new Event(EVENT));
}

export function useServiceCart() {
  return useSyncExternalStore(
    (cb) => {
      window.addEventListener(EVENT, cb);
      window.addEventListener("storage", cb);
      return () => {
        window.removeEventListener(EVENT, cb);
        window.removeEventListener("storage", cb);
      };
    },
    snapshot,
    () => empty
  );
}

export function addServiceToCart(line: Omit<ServiceCartLine, "quantity">, quantity = 1) {
  const current = snapshot();
  const found = current.find((l) => l.serviceId === line.serviceId);
  if (!found && current.length >= MAX_SERVICE_LINES) return;
  write(found
    ? current.map((l) => (l.serviceId === line.serviceId ? { ...l, name: line.name, priceMinor: line.priceMinor, quantity: Math.min(l.quantity + quantity, MAX_SERVICE_QUANTITY) } : l))
    : [...current, { ...line, quantity: Math.min(quantity, MAX_SERVICE_QUANTITY) }]);
}

export function setServiceQuantity(serviceId: string, quantity: number) {
  write(snapshot().flatMap((l) => (l.serviceId === serviceId ? (quantity > 0 ? [{ ...l, quantity: Math.min(quantity, MAX_SERVICE_QUANTITY) }] : []) : [l])));
}

/** Prices in the cart are refreshed from the page that shows the services (the server still prices the order). */
export function refreshServiceCart(services: { id: string; name: string; priceMinor: number | null }[]) {
  const byId = new Map(services.map((service) => [service.id, service]));
  const current = snapshot();
  const next = current.flatMap((line) => {
    const fresh = byId.get(line.serviceId);
    return fresh ? [{ ...line, name: fresh.name, priceMinor: fresh.priceMinor }] : [];
  });
  if (JSON.stringify(next) !== JSON.stringify(current)) write(next);
}

export function clearServiceCart() {
  write([]);
}

export { serviceCartTotals };

export const serviceCartWords = {
  uz: { notSure: "Bilmasangiz — mutaxassis chaqiring", call: "Chaqirish", add: "Savatga qo‘shish", inCart: "Savatda", cart: "Savat", products: (n: number) => `${n} ta mahsulot`, goToCart: "Savatga o‘tish", decrease: "Kamaytirish", increase: "Ko‘paytirish", from: "dan", priceAfterVisit: "Narx kelishiladi", items: (n: number) => `${n} ta xizmat`, total: "Jami", services: "Xizmatlar", checkout: "Rasmiylashtirish" },
  ru: { notSure: "Не знаете, что нужно? Вызовите специалиста", call: "Вызвать", add: "В корзину", inCart: "В корзине", cart: "Корзина", products: (n: number) => `товаров: ${n}`, goToCart: "Перейти в корзину", decrease: "Уменьшить", increase: "Увеличить", from: "от", priceAfterVisit: "Цена договорная", items: (n: number) => `${n} ${n % 10 === 1 && n % 100 !== 11 ? "услуга" : n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 12 || n % 100 > 14) ? "услуги" : "услуг"}`, total: "Итого", services: "Услуги", checkout: "Оформить" },
  en: { notSure: "Not sure? Call a specialist", call: "Call", add: "Add to cart", inCart: "In cart", cart: "Cart", products: (n: number) => `${n} product${n === 1 ? "" : "s"}`, goToCart: "Go to cart", decrease: "Decrease", increase: "Increase", from: "from", priceAfterVisit: "Price agreed", items: (n: number) => `${n} service${n === 1 ? "" : "s"}`, total: "Total", services: "Services", checkout: "Check out" }
} as const;

/** "From 100 000 so'm", or "price after the visit" when the service has no starting price. */
export function ServiceStartingPrice({ priceMinor, narrow = false }: { priceMinor: number | null; /** May break before the currency. */ narrow?: boolean }) {
  const { locale } = useSitePreferences();
  const w = serviceCartWords[locale];
  if (priceMinor === null || priceMinor <= 0) return <span className="service-price is-quote">{w.priceAfterVisit}</span>;
  const formatted = formatMinor(priceMinor, "UZS", locale);
  const amount = narrow ? breakBeforeCurrency(formatted) : formatted;
  return <span className="service-price">{locale === "uz" ? `${amount} ${w.from}` : `${w.from} ${amount}`}</span>;
}

/** Add a service to the services cart; once added, a quantity stepper and a link to the cart. */
export function AddServiceButton({ service, compact = false }: { service: Omit<ServiceCartLine, "quantity">; compact?: boolean }) {
  const { locale } = useSitePreferences();
  const w = serviceCartWords[locale];
  const quantity = useServiceCart().find((line) => line.serviceId === service.serviceId)?.quantity ?? 0;
  if (compact) {
    return <button type="button" className="service-add-compact" aria-label={`${w.add}: ${service.name}`} aria-pressed={quantity > 0} onClick={() => addServiceToCart(service)}>
      {quantity > 0 ? <span aria-hidden="true">{quantity}</span> : <span aria-hidden="true">+</span>}
    </button>;
  }
  if (quantity === 0) {
    return <button type="button" className="button service-add" onClick={() => addServiceToCart(service)}>{w.add}</button>;
  }
  return <div className="service-cart-action">
    <Link className="button secondary service-add" href="/cart">{w.goToCart}</Link>
    <div className="shop-qty" role="group" aria-label={service.name}>
      <button type="button" aria-label={w.decrease} onClick={() => setServiceQuantity(service.serviceId, quantity - 1)}>−</button>
      <span aria-live="polite">{quantity}</span>
      <button type="button" aria-label={w.increase} disabled={quantity >= MAX_SERVICE_QUANTITY} onClick={() => addServiceToCart(service)}>+</button>
    </div>
  </div>;
}

/** On a card: "+" puts the service in the cart (nothing else opens); once there, a small − n + stepper. */
export function ServiceStepper({ service }: { service: Omit<ServiceCartLine, "quantity"> }) {
  const { locale } = useSitePreferences();
  const w = serviceCartWords[locale];
  const quantity = useServiceCart().find((line) => line.serviceId === service.serviceId)?.quantity ?? 0;
  if (quantity === 0) {
    return <button type="button" className="service-add-compact" aria-label={`${w.add}: ${service.name}`} onClick={() => addServiceToCart(service)}><span aria-hidden="true">+</span></button>;
  }
  return <div className="service-stepper" role="group" aria-label={`${w.inCart}: ${service.name}`}>
    <button type="button" aria-label={w.decrease} onClick={() => setServiceQuantity(service.serviceId, quantity - 1)}>−</button>
    <span aria-live="polite">{quantity}</span>
    <button type="button" aria-label={w.increase} disabled={quantity >= MAX_SERVICE_QUANTITY} onClick={() => addServiceToCart(service)}>+</button>
  </div>;
}

/**
 * The bar at the bottom of the services pages: n services, total, "Check out". With an empty cart it is hidden, or,
 * when the specialist call is given, it offers that call for people who do not know what they need. Products in the
 * cart are counted too; with only products the floating cart button shows instead.
 */
export function ServiceCartBar({ emptyCall }: { emptyCall?: Omit<ServiceCartLine, "quantity"> | null } = {}) {
  const { locale } = useSitePreferences();
  const w = serviceCartWords[locale];
  const lines = useServiceCart();
  const products = useCart().reduce((sum, line) => sum + line.quantity, 0);
  const { totalMinor, count, unpriced } = serviceCartTotals(lines);
  if (count === 0 && emptyCall && products === 0) {
    return <div className="service-cart-bar is-empty" role="region" aria-label={w.cart}>
      <span>{w.notSure}</span>
      <button type="button" className="button secondary" onClick={() => addServiceToCart(emptyCall)}>{w.call}</button>
    </div>;
  }
  if (count === 0) return null;
  return <div className="service-cart-bar" role="region" aria-label={w.cart}>
    <div>
      <strong>{w.items(count)}{products > 0 && ` + ${w.products(products)}`}</strong>
      <span>{products > 0 ? w.services : w.total}: {serviceTotalText(totalMinor, unpriced, locale)}</span>
    </div>
    <Link className="button" href="/cart">{w.checkout}</Link>
  </div>;
}
