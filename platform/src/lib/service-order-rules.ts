// Rules for orders from the services cart: what the customer may send and how the total is counted.
// Pure (no database) so it can be tested; the route loads prices from the database and passes them in.

import { formatMinor } from "./format";

export type ServiceOrderLocale = "uz" | "ru" | "en";

const agreedPrice = {
  uz: { only: "Narx kelishiladi", plus: "kelishiladigan narx" },
  ru: { only: "Цена договорная", plus: "договорная цена" },
  en: { only: "Price agreed", plus: "agreed price" }
} as const;

/**
 * The cart total in words: the sum of the priced services; "Price agreed" when none has a price; with both,
 * "500 000 so'm + agreed price". The same text in the cart bar, the cart page and checkout.
 */
export function serviceTotalText(totalMinor: number, unpriced: boolean, locale: ServiceOrderLocale): string {
  const words = agreedPrice[locale];
  if (unpriced && totalMinor <= 0) return words.only;
  const amount = formatMinor(Math.max(0, totalMinor), "UZS", locale);
  return unpriced ? `${amount} + ${words.plus}` : amount;
}

/** The warning shown on service cards, in the cart and at checkout; checkout needs the customer's consent to it. */
export const servicePriceWarning: Record<ServiceOrderLocale, string> = {
  uz: "Ko‘rsatilgan narx boshlang‘ich narx. Obyekt ko‘rilib, ish hajmi kelishilgandan so‘ng yakuniy narx o‘zgarishi mumkin.",
  ru: "Указана начальная цена. После осмотра объекта и согласования объёма работ итоговая цена может измениться.",
  en: "The price shown is a starting price. The final price may change after the site is inspected and the scope of work is agreed."
};

/** Visit time windows the customer can choose. */
export const SERVICE_VISIT_SLOTS = ["09-12", "12-15", "15-18", "18-21"] as const;
export type ServiceVisitSlot = (typeof SERVICE_VISIT_SLOTS)[number];

export const SERVICE_PAYMENT_METHODS = ["CASH", "CARD"] as const;
export type ServicePaymentMethod = (typeof SERVICE_PAYMENT_METHODS)[number];

export const SERVICE_PAYMENT_STATUSES = ["UNPAID", "PAID", "CANCELLED"] as const;
export type ServicePaymentStatus = (typeof SERVICE_PAYMENT_STATUSES)[number];

export const MAX_SERVICE_LINES = 20;
export const MAX_SERVICE_QUANTITY = 20;
/** How far ahead a visit can be booked. */
export const MAX_VISIT_DAYS_AHEAD = 60;

export type ServiceOrderLineInput = { serviceId: string; quantity: number };

export type ServiceOrderInput = {
  lines: ServiceOrderLineInput[];
  address: string;
  latitude: number | null;
  longitude: number | null;
  visitDate: string;
  visitSlot: ServiceVisitSlot;
  phone: string;
  note: string;
  paymentMethod: ServicePaymentMethod;
  acceptTerms: true;
  promoCode: string;
  idempotencyKey: string | null;
};

export type ParseResult<T> = { ok: true; value: T } | { ok: false; error: string };

const ID = /^[A-Za-z0-9_-]{1,40}$/;
const KEY = /^[A-Za-z0-9_-]{8,80}$/;

function text(value: unknown, max: number): string {
  return typeof value === "string" ? value.trim().slice(0, max) : "";
}

function coordinate(value: unknown, limit: number): number | null {
  if (typeof value !== "number" || !Number.isFinite(value) || Math.abs(value) > limit) return null;
  return value;
}

/** Tashkent day (UTC+5) of a moment, as YYYY-MM-DD. */
export function tashkentDay(now: Date): string {
  return new Date(now.getTime() + 5 * 60 * 60 * 1000).toISOString().slice(0, 10);
}

/** The moment the chosen visit window opens (Tashkent time). */
export function visitStart(day: string, slot: ServiceVisitSlot): Date {
  return new Date(`${day}T${slot.slice(0, 2)}:00:00+05:00`);
}

/** Whether a visit day is today or later (Tashkent time) and not too far ahead. */
export function visitDateAllowed(day: string, now: Date): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) return false;
  const parsed = new Date(`${day}T00:00:00Z`);
  if (Number.isNaN(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== day) return false;
  const today = new Date(`${tashkentDay(now)}T00:00:00Z`);
  const days = Math.round((parsed.getTime() - today.getTime()) / 86_400_000);
  return days >= 0 && days <= MAX_VISIT_DAYS_AHEAD;
}

export function phoneValid(phone: string): boolean {
  const digits = phone.replace(/\D/g, "");
  return /^\+?[\d ()-]+$/.test(phone) && digits.length >= 9 && digits.length <= 15;
}

/** Checks the body of POST /api/service-orders. Error texts are Uzbek, like the other routes. */
export function parseServiceOrderInput(body: unknown, now = new Date()): ParseResult<ServiceOrderInput> {
  if (!body || typeof body !== "object") return { ok: false, error: "So‘rov noto‘g‘ri." };
  const data = body as Record<string, unknown>;
  if (!Array.isArray(data.lines) || data.lines.length === 0) return { ok: false, error: "Savat bo‘sh." };
  if (data.lines.length > MAX_SERVICE_LINES) return { ok: false, error: "Savatda xizmatlar juda ko‘p." };
  const merged = new Map<string, number>();
  for (const raw of data.lines) {
    const line = raw as Record<string, unknown> | null;
    const id = typeof line?.serviceId === "string" ? line.serviceId : "";
    const quantity = line?.quantity;
    if (!ID.test(id) || typeof quantity !== "number" || !Number.isInteger(quantity) || quantity < 1 || quantity > MAX_SERVICE_QUANTITY) {
      return { ok: false, error: "Savatdagi xizmat noto‘g‘ri." };
    }
    merged.set(id, Math.min(MAX_SERVICE_QUANTITY, (merged.get(id) ?? 0) + quantity));
  }
  const address = text(data.address, 500);
  if (address.length < 5) return { ok: false, error: "Manzilni kiriting." };
  const visitDate = text(data.visitDate, 10);
  if (!visitDateAllowed(visitDate, now)) return { ok: false, error: "Sanani bugundan boshlab 60 kun ichida tanlang." };
  const visitSlot = text(data.visitSlot, 10);
  if (!(SERVICE_VISIT_SLOTS as readonly string[]).includes(visitSlot)) return { ok: false, error: "Vaqt oralig‘ini tanlang." };
  const phone = text(data.phone, 30);
  if (!phoneValid(phone)) return { ok: false, error: "Telefon raqamini mamlakat kodi bilan kiriting." };
  const paymentMethod = text(data.paymentMethod, 10);
  if (!(SERVICE_PAYMENT_METHODS as readonly string[]).includes(paymentMethod)) return { ok: false, error: "To‘lov usulini tanlang." };
  if (data.acceptTerms !== true) return { ok: false, error: "Boshlang‘ich narx haqidagi shartga rozilik bering." };
  const rawKey = typeof data.idempotencyKey === "string" ? data.idempotencyKey : "";
  return {
    ok: true,
    value: {
      lines: [...merged].map(([serviceId, quantity]) => ({ serviceId, quantity })),
      address,
      latitude: coordinate(data.latitude, 90),
      longitude: coordinate(data.longitude, 180),
      visitDate,
      visitSlot: visitSlot as ServiceVisitSlot,
      phone,
      note: text(data.note, 1000),
      paymentMethod: paymentMethod as ServicePaymentMethod,
      acceptTerms: true,
      promoCode: text(data.promoCode, 40).toUpperCase(),
      idempotencyKey: KEY.test(rawKey) ? rawKey : null
    }
  };
}

export type PricedService = { id: string; name: string; startingPriceMinor: number | null };
export type PricedLine = { serviceId: string; name: string; unitPriceMinor: number | null; quantity: number };

/**
 * Lines with prices from the database. A service that is missing or switched off makes the whole order fail,
 * so the customer never pays for something other than what the cart showed.
 */
export function priceServiceLines(lines: ServiceOrderLineInput[], services: PricedService[]): ParseResult<{ lines: PricedLine[]; subtotalMinor: number; hasUnpriced: boolean }> {
  const byId = new Map(services.map((service) => [service.id, service]));
  const priced: PricedLine[] = [];
  let subtotalMinor = 0;
  let hasUnpriced = false;
  for (const line of lines) {
    const service = byId.get(line.serviceId);
    if (!service) return { ok: false, error: "Savatdagi xizmatlardan biri endi mavjud emas. Savatni yangilang." };
    const unit = service.startingPriceMinor;
    const hasPrice = typeof unit === "number" && Number.isSafeInteger(unit) && unit > 0;
    if (hasPrice) subtotalMinor += unit * line.quantity;
    else hasUnpriced = true;
    priced.push({ serviceId: service.id, name: service.name, unitPriceMinor: hasPrice ? unit : null, quantity: line.quantity });
  }
  return { ok: true, value: { lines: priced, subtotalMinor, hasUnpriced } };
}

/** Which payment statuses staff may move an order to from its current one. */
export function servicePaymentTransitionAllowed(from: string, to: string): boolean {
  if (from === "UNPAID") return to === "PAID" || to === "CANCELLED";
  return false;
}

export const serviceSlotLabel: Record<ServiceVisitSlot, string> = {
  "09-12": "09:00–12:00",
  "12-15": "12:00–15:00",
  "15-18": "15:00–18:00",
  "18-21": "18:00–21:00"
};

/**
 * The cart's total: only services with a price count. A service without one ("price agreed") never adds 0 so'm
 * as if it were free; `unpriced` tells the page to say its price is agreed after the visit.
 */
export function serviceCartTotals(lines: { priceMinor: number | null; quantity: number }[]) {
  let totalMinor = 0;
  let count = 0;
  let unpriced = false;
  for (const line of lines) {
    count += line.quantity;
    if (line.priceMinor === null || !Number.isSafeInteger(line.priceMinor) || line.priceMinor <= 0) unpriced = true;
    else totalMinor += line.priceMinor * line.quantity;
  }
  return { totalMinor, count, unpriced };
}
