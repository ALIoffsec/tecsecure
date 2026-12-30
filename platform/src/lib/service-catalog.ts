// Services from the database as the site shows them: in the visitor's language, with their "Details" link.

export type ServiceLocale = "uz" | "ru" | "en";

export type ServiceCard = {
  id: string;
  slug: string;
  name: string;
  description: string;
  translations: unknown;
  icon: string | null;
  pricingType: string;
  startingPriceMinor: number | null;
  seoPath: string | null;
  imageId: string | null;
  category: { slug: string; name: string } | null;
};

/** The service the owner prices at a fixed fee: it leads the page and the cart. */
export const SPECIALIST_CALL_SLUG = "mutaxassis-chaqirish";

function translated(value: unknown, locale: ServiceLocale, field: "name" | "description"): string {
  if (locale === "uz" || !value || typeof value !== "object") return "";
  const entry = (value as Record<string, unknown>)[locale];
  if (!entry || typeof entry !== "object") return "";
  const text = (entry as Record<string, unknown>)[field];
  return typeof text === "string" ? text.trim() : "";
}

/** Name and description in the visitor's language, falling back to Uzbek. */
export function serviceText(service: Pick<ServiceCard, "name" | "description" | "translations">, locale: ServiceLocale) {
  return {
    name: translated(service.translations, locale, "name") || service.name,
    description: translated(service.translations, locale, "description") || service.description
  };
}

/** The first sentence (or the first ~140 characters) for a card. */
export function shortDescription(text: string, max = 140): string {
  const clean = text.replace(/\s+/g, " ").trim();
  const sentence = clean.match(/^.+?[.!?](\s|$)/)?.[0]?.trim() ?? clean;
  return sentence.length <= max ? sentence : `${sentence.slice(0, max - 1).trimEnd()}…`;
}

/**
 * "Details": the service's SEO landing page when it has one (the Russian visitor gets its /ru/uslugi twin when
 * known), otherwise /services/[slug]. Only site-relative paths are used.
 */
export function serviceDetailsHref(service: Pick<ServiceCard, "slug" | "seoPath">, ruPaths: Record<string, string> = {}, locale: ServiceLocale = "uz"): string {
  const seo = service.seoPath && /^\/[a-z0-9/-]+$/.test(service.seoPath) && !service.seoPath.startsWith("//") ? service.seoPath : null;
  if (seo && locale === "ru" && ruPaths[seo]) return ruPaths[seo];
  return seo ?? `/services/${service.slug}`;
}

export const serviceCategoryLabels: Record<string, Record<ServiceLocale, string>> = {
  chaqiruv: { uz: "Mutaxassis chaqiruvi", ru: "Вызов специалиста", en: "Specialist call" },
  xavfsizlik: { uz: "Videokuzatuv", ru: "Видеонаблюдение", en: "Surveillance" },
  tarmoq: { uz: "Tarmoq va internet", ru: "Сеть и интернет", en: "Network and internet" },
  kompyuter: { uz: "Kompyuter va ofis", ru: "Компьютеры и офис", en: "Computers and office" },
  server: { uz: "Serverlar", ru: "Серверы", en: "Servers" },
  audit: { uz: "Audit va loyiha", ru: "Аудит и проект", en: "Audit and planning" }
};

/** Categories that have services, in the order their first service appears. */
export function serviceCategories(services: Pick<ServiceCard, "category">[]): { slug: string; name: string }[] {
  const seen = new Map<string, string>();
  for (const service of services) if (service.category && !seen.has(service.category.slug)) seen.set(service.category.slug, service.category.name);
  return [...seen].map(([slug, name]) => ({ slug, name }));
}

/**
 * The home page's services: every published one in admin order, except main services staff took off the home
 * page in Site blocks (a main service is matched to its database row by its landing page).
 */
export function homeServices<T extends Pick<ServiceCard, "seoPath">>(services: T[], mainHrefs: Record<string, string>, chosenMainIds: string[]): T[] {
  const hidden = new Set(Object.entries(mainHrefs).filter(([id]) => !chosenMainIds.includes(id)).map(([, href]) => href));
  return services.filter((service) => !service.seoPath || !hidden.has(service.seoPath));
}
