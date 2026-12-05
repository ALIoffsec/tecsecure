// First-purchase promo: settings, the discount sum and the redeem step. No database here, so every rule can be
// tested; lib/promo.ts gives the redeem step its database "port" (locks and queries inside one transaction).

export const PROMO_SETTING_KEY = "firstPurchasePromo";
export const PROMO_SCOPES = ["PRODUCT", "SERVICE", "LEARNING"] as const;
export type PromoScope = (typeof PROMO_SCOPES)[number];

export type PromoSettings = {
  enabled: boolean;
  code: string;
  /** Whole percent, 1–90. */
  percent: number;
  /** The most the discount may be, in tiyin. */
  maxMinor: number;
  scopes: Record<PromoScope, boolean>;
};

export const defaultPromoSettings: PromoSettings = {
  enabled: true,
  code: "YANGI20",
  percent: 20,
  maxMinor: 200_000 * 100,
  scopes: { PRODUCT: true, SERVICE: true, LEARNING: true }
};

const CODE = /^[A-Z0-9_-]{3,24}$/;

export function normalizePromoCode(value: unknown): string {
  return typeof value === "string" ? value.trim().toUpperCase().replace(/\s+/g, "") : "";
}

/** Stored settings, with anything missing or invalid replaced by the default. */
export function parsePromoSettings(raw: string | null | undefined): PromoSettings {
  if (!raw) return defaultPromoSettings;
  try {
    const data = JSON.parse(raw) as Record<string, unknown>;
    const code = normalizePromoCode(data.code);
    const percent = typeof data.percent === "number" && Number.isInteger(data.percent) && data.percent >= 1 && data.percent <= 90 ? data.percent : defaultPromoSettings.percent;
    const maxMinor = typeof data.maxMinor === "number" && Number.isSafeInteger(data.maxMinor) && data.maxMinor >= 100 && data.maxMinor % 100 === 0 ? data.maxMinor : defaultPromoSettings.maxMinor;
    const scopes = (data.scopes && typeof data.scopes === "object" ? data.scopes : {}) as Record<string, unknown>;
    return {
      enabled: typeof data.enabled === "boolean" ? data.enabled : defaultPromoSettings.enabled,
      code: CODE.test(code) ? code : defaultPromoSettings.code,
      percent,
      maxMinor,
      scopes: Object.fromEntries(PROMO_SCOPES.map((scope) => [scope, typeof scopes[scope] === "boolean" ? scopes[scope] : true])) as Record<PromoScope, boolean>
    };
  } catch {
    return defaultPromoSettings;
  }
}

/** Checks settings staff send from the admin panel. */
export function validatePromoSettings(body: unknown): { ok: true; value: PromoSettings } | { ok: false; error: string } {
  if (!body || typeof body !== "object") return { ok: false, error: "Sozlamalar noto‘g‘ri." };
  const data = body as Record<string, unknown>;
  const code = normalizePromoCode(data.code);
  if (!CODE.test(code)) return { ok: false, error: "Promokod 3–24 ta lotin harf yoki raqamdan iborat bo‘lsin." };
  if (typeof data.percent !== "number" || !Number.isInteger(data.percent) || data.percent < 1 || data.percent > 90) return { ok: false, error: "Foiz 1 dan 90 gacha butun son bo‘lsin." };
  if (typeof data.maxMinor !== "number" || !Number.isSafeInteger(data.maxMinor) || data.maxMinor < 100 || data.maxMinor % 100 !== 0) return { ok: false, error: "Eng ko‘p summa butun so‘mda bo‘lsin." };
  const scopes = (data.scopes && typeof data.scopes === "object" ? data.scopes : {}) as Record<string, unknown>;
  return {
    ok: true,
    value: {
      enabled: data.enabled === true,
      code,
      percent: data.percent,
      maxMinor: data.maxMinor,
      scopes: Object.fromEntries(PROMO_SCOPES.map((scope) => [scope, scopes[scope] === true])) as Record<PromoScope, boolean>
    }
  };
}

/** min(total × percent, max), in whole so'm (tiyin are dropped), never more than the total itself. */
export function promoDiscountMinor(totalMinor: number, settings: Pick<PromoSettings, "percent" | "maxMinor">): number {
  if (!Number.isSafeInteger(totalMinor) || totalMinor <= 0) return 0;
  const raw = Math.round((totalMinor * settings.percent) / 100 / 100) * 100;
  return Math.max(0, Math.min(raw, settings.maxMinor, Math.floor(totalMinor / 100) * 100));
}

/** For learning paid in TEC: the TEC taken off, worth at most the cap in so'm at the TEC price. */
export function promoDiscountTec(priceTec: number, tecPriceMinor: number, settings: Pick<PromoSettings, "percent" | "maxMinor">): number {
  if (!Number.isSafeInteger(priceTec) || priceTec <= 0 || tecPriceMinor <= 0) return 0;
  const raw = Math.round((priceTec * settings.percent) / 100);
  const cap = Math.floor(settings.maxMinor / tecPriceMinor);
  return Math.max(0, Math.min(raw, cap, priceTec));
}

/** Digits only, so "+998 90 123-45-67" and "998901234567" are the same phone. */
export function phoneKey(phone: string | null | undefined): string {
  return (phone ?? "").replace(/\D/g, "");
}

export type PromoRefusal = "OFF" | "SCOPE" | "CODE" | "PHONE" | "NOT_FIRST" | "USED" | "NOTHING_TO_DISCOUNT";

/** Uzbek errors for the routes (the pages show their own texts by code). */
export const promoRefusalText: Record<PromoRefusal, string> = {
  OFF: "Bu promokod hozir amal qilmaydi.",
  SCOPE: "Bu promokod bu turdagi xaridga qo‘llanmaydi.",
  CODE: "Promokod noto‘g‘ri.",
  PHONE: "Promokoddan foydalanish uchun telefon raqamingizni tasdiqlang.",
  NOT_FIRST: "Promokod faqat birinchi xarid uchun.",
  USED: "Bu promokod bu hisob yoki telefon bilan allaqachon ishlatilgan.",
  NOTHING_TO_DISCOUNT: "Promokod narxi bor xaridga qo‘llanadi."
};

/** What the redeem step needs from storage. All calls run inside one transaction. */
export type PromoPort = {
  /** Serializes every redeem for this person: takes the account lock and the phone lock (held to the end). */
  lock(userId: string, phone: string): Promise<void>;
  /** Accounts that share this verified phone (always includes userId). */
  accountsWithPhone(userId: string, phone: string): Promise<string[]>;
  /** Purchases of these accounts that count (paid or waiting for payment, not cancelled). */
  countPurchases(userIds: string[]): Promise<number>;
  /** A redemption not given back, by any of these accounts or by this phone. */
  hasActiveRedemption(userIds: string[], phone: string): Promise<boolean>;
  createRedemption(row: { userId: string; phone: string; code: string; scope: PromoScope; orderRef: string; amountMinor: number }): Promise<void>;
};

export type RedeemInput = {
  settings: PromoSettings;
  scope: PromoScope;
  code: string;
  userId: string;
  /** The account's phone when it is verified; null otherwise. */
  verifiedPhone: string | null;
  orderRef: string;
  /** The discount this purchase would get (already computed with promoDiscountMinor or the TEC rule), in tiyin. */
  amountMinor: number;
};

/** Checks the code, then, under the person's locks, that this is their first purchase, and records the use. */
export async function redeemFirstPurchase(port: PromoPort, input: RedeemInput): Promise<{ ok: true } | { ok: false; reason: PromoRefusal }> {
  const { settings } = input;
  if (!settings.enabled) return { ok: false, reason: "OFF" };
  if (normalizePromoCode(input.code) !== settings.code) return { ok: false, reason: "CODE" };
  if (!settings.scopes[input.scope]) return { ok: false, reason: "SCOPE" };
  const phone = phoneKey(input.verifiedPhone);
  if (phone.length < 9) return { ok: false, reason: "PHONE" };
  if (!Number.isSafeInteger(input.amountMinor) || input.amountMinor <= 0) return { ok: false, reason: "NOTHING_TO_DISCOUNT" };
  await port.lock(input.userId, phone);
  const accounts = await port.accountsWithPhone(input.userId, phone);
  if (await port.hasActiveRedemption(accounts, phone)) return { ok: false, reason: "USED" };
  if (await port.countPurchases(accounts) > 0) return { ok: false, reason: "NOT_FIRST" };
  await port.createRedemption({ userId: input.userId, phone, code: settings.code, scope: input.scope, orderRef: input.orderRef, amountMinor: input.amountMinor });
  return { ok: true };
}
