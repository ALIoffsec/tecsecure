/**
 * Staff-only review marks for catalogue products: where a product's data came from and what still needs a look.
 * Stored in one SiteSetting row (never on the Product row), so nothing here can reach a public page.
 */

export const PRODUCT_REVIEW_KEY = "productReviewFlags";

/** official/web: checked against a maker's page; supplier: built only from the supplier's listing; staff: a person checked it. */
export const REVIEW_SOURCES = ["official", "web", "supplier", "staff"] as const;
export type ReviewSource = (typeof REVIEW_SOURCES)[number];

export type ProductReview = {
  source?: ReviewSource;
  /** Labels of figures the maker's page did not confirm, e.g. "Weight". */
  conflicts?: string[];
  /** The supplier no longer sells it. */
  discontinued?: boolean;
};
export type ProductReviewMap = Record<string, ProductReview>;

const MAX_LABELS = 20;
const cleanLabels = (value: unknown) =>
  Array.isArray(value)
    ? [...new Set(value.filter((item): item is string => typeof item === "string").map((item) => item.trim().slice(0, 60)).filter(Boolean))].slice(0, MAX_LABELS)
    : [];

/** Keeps only well-formed entries; anything else in the stored JSON is dropped. */
export function parseReview(value: unknown): ProductReview | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const raw = value as Record<string, unknown>;
  const review: ProductReview = {};
  if (typeof raw.source === "string" && (REVIEW_SOURCES as readonly string[]).includes(raw.source)) review.source = raw.source as ReviewSource;
  const conflicts = cleanLabels(raw.conflicts);
  if (conflicts.length) review.conflicts = conflicts;
  if (raw.discontinued === true) review.discontinued = true;
  return Object.keys(review).length ? review : null;
}

export function parseReviewMap(text: string | null | undefined): ProductReviewMap {
  if (!text) return {};
  let data: unknown;
  try { data = JSON.parse(text); } catch { return {}; }
  if (!data || typeof data !== "object" || Array.isArray(data)) return {};
  const map: ProductReviewMap = {};
  for (const [id, value] of Object.entries(data as Record<string, unknown>)) {
    const review = parseReview(value);
    if (review && /^[A-Za-z0-9_-]{1,40}$/.test(id)) map[id] = review;
  }
  return map;
}

/** A person checked the product: the source becomes "staff" and the open questions are cleared. */
export function markChecked(map: ProductReviewMap, id: string): ProductReviewMap {
  const previous = map[id] ?? {};
  return { ...map, [id]: { source: "staff", ...(previous.discontinued ? { discontinued: true } : {}) } };
}

export type ReviewTone = "danger" | "warning" | "info" | "verified" | "supplier" | "conflict" | "muted";
export type ReviewChip = { key: string; tone: ReviewTone; detail?: string };

type ReviewedProduct = {
  media: unknown; priceMinor: number | null; specifications: unknown; categoryId: string | null; translations?: unknown;
};

const hasDetails = (value: unknown) => Boolean(value) && typeof value === "object" && Object.keys(value as object).length > 0;
const mediaCount = (value: unknown) => (Array.isArray(value) ? value.filter((id) => typeof id === "string").length : 0);

/** Languages whose product name is missing; Uzbek is the base text, so only ru and en are checked. */
export function missingLanguages(translations: unknown): string[] {
  const all = translations && typeof translations === "object" ? (translations as Record<string, unknown>) : {};
  return (["ru", "en"] as const).filter((locale) => {
    const part = all[locale];
    return !(part && typeof part === "object" && typeof (part as Record<string, unknown>).name === "string" && ((part as Record<string, unknown>).name as string).trim());
  }).map((locale) => locale.toUpperCase());
}

/** Every mark a product shows in the admin list, most urgent first. */
export function reviewChips(product: ReviewedProduct, review: ProductReview | null | undefined): ReviewChip[] {
  const chips: ReviewChip[] = [];
  if (mediaCount(product.media) === 0) chips.push({ key: "noPhoto", tone: "danger" });
  if (product.priceMinor === null) chips.push({ key: "noPrice", tone: "danger" });
  if (review?.conflicts?.length && review.source !== "staff") chips.push({ key: "conflict", tone: "conflict", detail: review.conflicts.join(", ") });
  if (!hasDetails(product.specifications)) chips.push({ key: "noSpecs", tone: "warning" });
  if (!product.categoryId) chips.push({ key: "noCategory", tone: "warning" });
  const languages = missingLanguages(product.translations);
  if (languages.length) chips.push({ key: "noTranslation", tone: "info", detail: languages.join(", ") });
  if (review?.discontinued) chips.push({ key: "discontinued", tone: "muted" });
  if (review?.source === "supplier") chips.push({ key: "supplierOnly", tone: "supplier" });
  if (review?.source === "official" || review?.source === "web") chips.push({ key: "verified", tone: "verified" });
  if (review?.source === "staff") chips.push({ key: "staffChecked", tone: "verified" });
  return chips;
}

/** The "Checked" button makes sense only while the data source still needs a person. */
export const needsCheck = (review: ProductReview | null | undefined) => review?.source === "supplier" || Boolean(review?.conflicts?.length && review.source !== "staff");

/** Filters the admin list can apply from the stored marks (the computed gaps have their own "incomplete" filter). */
export const REVIEW_FILTERS = ["conflict", "supplier", "verified", "staff", "discontinued"] as const;
export type ReviewFilter = (typeof REVIEW_FILTERS)[number];

export function matchesReviewFilter(review: ProductReview, filter: ReviewFilter): boolean {
  if (filter === "conflict") return Boolean(review.conflicts?.length) && review.source !== "staff";
  if (filter === "supplier") return review.source === "supplier";
  if (filter === "verified") return review.source === "official" || review.source === "web";
  if (filter === "staff") return review.source === "staff";
  return review.discontinued === true;
}
