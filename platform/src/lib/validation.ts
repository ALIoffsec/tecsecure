import { z } from "zod";

// 100 billion UZS in tiyin; keeps cart totals inside Number.MAX_SAFE_INTEGER.
export const MAX_PRICE_MINOR = 10_000_000_000_000;

/** Domains the site gives to accounts without a real mailbox (phone, Telegram, deleted). Nobody may type them in. */
const RESERVED_EMAIL_DOMAINS = ["accounts.tecsecure.invalid", "deleted.invalid"];

export function isReservedEmail(email: string): boolean {
  const domain = email.trim().toLowerCase().split("@").pop() ?? "";
  return RESERVED_EMAIL_DOMAINS.some((reserved) => domain === reserved || domain.endsWith(`.${reserved}`));
}

/** A stand-in address for an account made by phone or Telegram. Random, so an old or taken one never blocks a new account. */
export function standInEmail(kind: "phone" | "tg"): string {
  const bytes = globalThis.crypto.getRandomValues(new Uint8Array(8));
  return `${kind}-${Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("")}@accounts.tecsecure.invalid`;
}

export const reservedEmailMessage = "Bu email manzilini ishlatib bo‘lmaydi.";

export const registerSchema = z.object({
  name: z.string().trim().min(2).max(100),
  email: z.string().trim().email().max(254).transform((value) => value.toLowerCase()).refine((value) => !isReservedEmail(value), reservedEmailMessage),
  password: z.string().min(8).max(128)
});

export const loginSchema = z.object({
  email: z.string().trim().email().max(254).transform((value) => value.toLowerCase()),
  password: z.string().min(1).max(128),
  audience: z.enum(["customer", "staff"]).optional().default("customer")
});

export const serviceSchema = z.object({
  name: z.string().trim().min(2).max(120),
  description: z.string().trim().min(5).max(5000),
  icon: z.string().trim().max(12).optional().default("IT"),
  pricingType: z.enum(["ONE_TIME", "MONTHLY", "ANNUAL", "QUOTE"]).default("QUOTE"),
  startingPriceMinor: z.number().int().nonnegative().nullable().optional(),
  currency: z.string().length(3).default("UZS"),
  status: z.enum(["DRAFT", "PUBLISHED", "ARCHIVED"]).default("PUBLISHED"),
  availability: z.boolean().default(true),
  media: z.array(z.string().cuid()).max(20).default([]),
  sortOrder: z.number().int().min(0).max(9999).default(100),
  seoPath: z.string().trim().max(200).regex(/^\/[a-z0-9\/-]*$/).nullable().optional().or(z.literal("").transform(() => null)),
  translations: z.object({
    ru: z.object({ name: z.string().trim().max(120), description: z.string().trim().max(5000) }).partial().optional(),
    en: z.object({ name: z.string().trim().max(120), description: z.string().trim().max(5000) }).partial().optional()
  }).optional()
});

export const requestSchema = z.object({
  mode: z.enum(["detailed", "callback"]).default("detailed"),
  topic: z.string().trim().max(160).optional(),
  name: z.string().trim().max(100).optional().default(""),
  phone: z.string().trim().min(7).max(30).refine(value =>
    /^\+?[\d ()-]+$/.test(value) && value.replace(/\D/g, "").length >= 7 && value.replace(/\D/g, "").length <= 15,
    "Telefon raqamini mamlakat kodi bilan kiriting."),
  email: z.string().trim().email().max(254).optional().or(z.literal("")),
  organizationName: z.string().trim().max(160).optional(),
  city: z.string().trim().max(100).optional(),
  location: z.string().trim().max(500).optional(),
  serviceId: z.string().regex(/^[A-Za-z0-9_-]{1,40}$/).optional().or(z.literal("")),
  description: z.string().trim().max(5000).optional().default(""),
  budgetRange: z.string().trim().max(100).optional(),
  preferredContactTime: z.string().trim().max(120).optional(),
  consent: z.literal(true)
}).superRefine((request, context) => {
  if ((request.mode === "detailed" || request.name.length > 0) && request.name.length < 2) {
    context.addIssue({ code: "custom", path: ["name"], message: "Ism kamida 2 belgidan iborat bo‘lsin." });
  }
  if (request.mode === "detailed" && request.description.length < 5) {
    context.addIssue({ code: "custom", path: ["description"], message: "Vazifani kamida 5 belgi bilan yozing." });
  }
}).transform(request => ({
  ...request,
  name: request.name || "Ism ko‘rsatilmagan (qayta qo‘ng‘iroq)",
  description: [
    request.mode === "callback" ? "Qayta qo‘ng‘iroq so‘rovi." : "",
    request.topic ? `Yo‘nalish: ${request.topic}` : "",
    request.description
  ].filter(Boolean).join("\n")
}));

const productDetailValue = z.union([z.string().trim().max(1000), z.number(), z.boolean()]);
const productLanguage = z.object({
  name: z.string().trim().min(2).max(200).optional(),
  description: z.string().trim().min(5).max(5000).optional(),
  specifications: z.record(z.string(), productDetailValue).nullable().optional(),
  compatibility: z.union([z.array(z.string().trim().max(160)).max(50), z.record(z.string(), productDetailValue)]).nullable().optional()
});

export const productSchema = z.object({
  name: z.string().trim().min(2).max(160),
  description: z.string().trim().min(5).max(5000),
  sku: z.string().trim().max(80).optional(),
  brand: z.string().trim().max(100).optional(),
  model: z.string().trim().max(120).optional(),
  categoryId: z.string().cuid().nullable().optional(),
  specifications: z.record(z.string(), z.union([z.string().trim().max(1000), z.number(), z.boolean()])).nullable().optional(),
  compatibility: z.union([z.array(z.string().trim().max(160)).max(50), z.record(z.string(), z.union([z.string().trim().max(1000), z.number(), z.boolean()]))]).nullable().optional(),
  priceMinor: z.number().int().nonnegative().max(MAX_PRICE_MINOR).nullable().optional(),
  currency: z.string().length(3).default("UZS"),
  stockStatus: z.enum(["UNKNOWN", "IN_STOCK", "OUT_OF_STOCK", "ON_REQUEST"]).default("UNKNOWN"),
  warrantyDescription: z.string().trim().max(500).optional(),
  status: z.enum(["DRAFT", "PUBLISHED", "ARCHIVED"]).default("DRAFT"),
  media: z.array(z.string().cuid()).max(20).default([]),
  translations: z.object({ ru: productLanguage.optional(), en: productLanguage.optional() }).nullable().optional()
});

export const projectSchema = z.object({
  name: z.string().trim().min(2).max(160),
  city: z.string().trim().max(100).optional(),
  notes: z.string().trim().max(3000).optional(),
  items: z.array(z.object({
    productId: z.string().cuid().optional(),
    serviceId: z.string().regex(/^[A-Za-z0-9_-]{1,40}$/).optional(),
    quantity: z.number().int().min(1).max(1000)
  }).refine((item) => Boolean(item.productId) !== Boolean(item.serviceId), "Har bir qator mahsulot yoki xizmatdan bittasini tanlashi kerak.")).max(100).default([])
});

export const quotationSchema = z.object({
  projectId: z.string().cuid(),
  currency: z.string().length(3).default("UZS"),
  validUntil: z.string().datetime().optional(),
  assumptions: z.string().trim().max(5000).optional(),
  exclusions: z.string().trim().max(5000).optional(),
  items: z.array(z.object({
    productId: z.string().cuid().optional(),
    serviceId: z.string().regex(/^[A-Za-z0-9_-]{1,40}$/).optional(),
    description: z.string().trim().min(2).max(500),
    quantity: z.number().int().min(1).max(10000),
    unitPriceMinor: z.number().int().nonnegative().max(2_147_483_647),
    discountMinor: z.number().int().nonnegative().max(2_147_483_647).default(0)
  }).refine((item) => !(item.productId && item.serviceId), "Bir qatorga mahsulot va xizmatni birga bog‘lab bo‘lmaydi.")).min(1).max(100)
});

export const organizationSchema = z.object({
  name: z.string().trim().min(2).max(160),
  type: z.string().trim().max(100).optional(),
  email: z.string().trim().email().max(254).optional().or(z.literal("")),
  phone: z.string().trim().max(30).optional(),
  billingAddress: z.string().trim().max(500).optional(),
  location: z.object({
    name: z.string().trim().min(2).max(120),
    address: z.string().trim().min(3).max(500),
    city: z.string().trim().max(100).optional()
  }).optional()
});

export const deviceSchema = z.object({
  organizationId: z.string().cuid(),
  locationId: z.string().cuid().optional(),
  type: z.string().trim().min(2).max(100),
  manufacturer: z.string().trim().max(100).optional(),
  model: z.string().trim().max(120).optional(),
  serialNumber: z.string().trim().max(160).optional(),
  hostname: z.string().trim().max(253).optional(),
  installedAt: z.string().datetime().optional(),
  warrantyEndsAt: z.string().datetime().optional()
});

export const newsSchema = z.object({
  title: z.string().trim().min(3).max(180),
  excerpt: z.string().trim().min(5).max(500),
  content: z.string().trim().min(20).max(20000),
  status: z.enum(["DRAFT", "PUBLISHED", "ARCHIVED"]).default("DRAFT"),
  media: z.array(z.string().cuid()).max(20).default([])
});

export const invoiceSchema = z.object({
  quotationId: z.string().cuid(),
  dueAt: z.string().datetime().optional()
});

export const manualPaymentSchema = z.object({
  amountMinor: z.number().int().positive().max(2_000_000_000),
  method: z.enum(["BANK_TRANSFER", "CASH", "OTHER"]),
  // Cash gets its reference from the server.
  reference: z.string().trim().min(2).max(160).optional(),
  proofMediaId: z.string().min(1).max(40).optional()
}).refine(payment => payment.method === "CASH" || Boolean(payment.reference), { path: ["reference"], message: "To‘lov hujjati raqamini yozing." });

export const subscriptionPlanSchema = z.object({
  name: z.string().trim().min(2).max(100),
  interval: z.enum(["MONTHLY", "ANNUAL", "CUSTOM"]),
  priceMinor: z.number().int().nonnegative().nullable().optional(),
  currency: z.string().length(3).default("UZS"),
  trialDays: z.number().int().min(0).max(90).default(30),
  features: z.array(z.string().trim().min(1).max(160)).max(30).default([])
});

export const subscriptionSchema = z.object({
  organizationId: z.string().cuid(),
  planId: z.string().cuid(),
  consent: z.literal(true)
});

/**
 * Zod applies .default() even inside .partial(), so a PATCH that omits a field would silently reset it
 * (for example archiving a plan would wipe its currency). Keeps only the fields the request actually sent.
 */
export function onlyProvided<T extends object>(data: T, body: unknown): Partial<T> {
  if (typeof body !== "object" || body === null) return {};
  return Object.fromEntries(Object.entries(data).filter(([key]) => Object.hasOwn(body, key))) as Partial<T>;
}
