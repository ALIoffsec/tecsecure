/**
 * The AI helpers' rules that need no database: their settings, what is hidden before a text leaves the site,
 * and the checks on what comes back. Pure, tested alone (ai-rules.test.ts).
 */
import { z } from "zod";

/** OFF: nothing is sent. DRAFT: staff see a ready reply and send it. AUTO: safe replies go out by themselves. */
export const AI_CHAT_MODES = ["OFF", "DRAFT", "AUTO"] as const;
export type AiChatMode = (typeof AI_CHAT_MODES)[number];

/** The owner's own notes for the helper (SiteSetting). */
export const AI_KNOWLEDGE_KEY = "ai:knowledge";
export const AI_KNOWLEDGE_MAX = 6000;

export const AI_DEFAULT_MODEL = "gemini-3.8-flash";
/** Answers in a second or two; a waiting customer needs that more than longer thought. */
export const AI_CHAT_MODEL = "gemini-3.5-flash-lite";
const modelName = z.string().trim().regex(/^[a-z0-9][a-z0-9.\-]{2,60}$/);

export const aiSettingsSchema = z.object({
  chat: z.enum(AI_CHAT_MODES).default("OFF"),
  content: z.boolean().default(false),
  /** For product texts. */
  model: modelName.default(AI_DEFAULT_MODEL),
  chatModel: modelName.default(AI_CHAT_MODEL),
  /** Model calls a day, so the free quota (or a paid one) is never used up by surprise. */
  chatPerDay: z.number().int().min(1).max(5000).default(150),
  contentPerDay: z.number().int().min(1).max(2000).default(40)
});
export type AiSettings = z.infer<typeof aiSettingsSchema>;
export const aiDefaults: AiSettings = aiSettingsSchema.parse({});

/** Unreadable settings mean "off", never an unexpected "on". */
export function parseAiSettings(text: string | null | undefined): AiSettings {
  if (!text) return aiDefaults;
  try {
    const parsed = aiSettingsSchema.safeParse(JSON.parse(text));
    return parsed.success ? parsed.data : aiDefaults;
  } catch { return aiDefaults; }
}

/** Phone numbers, cards, e-mails, links and account names are hidden before a customer's text leaves the site. */
export function hidePersonal(text: string): string {
  return text
    .replace(/https?:\/\/\S+/gi, "[havola]")
    .replace(/[^\s@]+@[^\s@]+\.[^\s@]+/g, "[email]")
    .replace(/(^|[\s(])@[a-z0-9_.]{3,}/gi, "$1[profil]")
    .replace(/\+?\d(?:[\s().-]{0,2}\d){8,}/g, "[raqam]")
    .replace(/\b[A-Z]{2}\s?\d{7}\b/g, "[hujjat]");
}

/** Every number in a text as plain digits: "1 250 000,50" is 1250000. */
export function numbersIn(text: string): string[] {
  const found = text.match(/\d{1,3}(?:[\s\u00a0\u202f.,]\d{3})+(?!\d)(?:[.,]\d{1,2}(?!\d))?|\d+(?:[.,]\d+)?/g) ?? [];
  return found.map(raw => {
    const grouped = /^\d{1,3}(?:[\s\u00a0\u202f.,]\d{3})+/.exec(raw)?.[0];
    if (grouped) return grouped.replace(/\D/g, "").replace(/^0+(?=\d)/, "");
    return raw.replace(",", ".").replace(/^0+(?=\d)/, "").replace(/\.0+$/, "");
  });
}

/** Numbers in `text` that none of the sources contains. */
export function unknownNumbers(text: string, sources: string[]): string[] {
  const known = new Set(sources.flatMap(numbersIn));
  return [...new Set(numbersIn(text))].filter(number => !known.has(number));
}

/** Picture sizes are everyday words about cameras, not facts about our goods. */
const COMMON_NUMBERS = ["1080", "1440", "2160"];
/** A promise goes out only when the facts speak of the same thing. */
const PROMISES = [/chegirma|skidka|скидк|discount/i, /bepul|tekin|бесплатн|for free|free of charge/i, /omborda (bor|mavjud)|есть на складе|в наличии|in stock/i, /kafolat beraman|kafolatlayman|гарантирую|i guarantee/i];

const MONEY = /(\d[\d\s\u00a0.,]*)\s*(mln|million|ming|mingta|тыс|млн|thousand|so[‘’ʻ'`]?m|сум|uzs|usd|dollar|доллар|\$|%|foiz|процент)/gi;

/**
 * Why a reply must not go out by itself (null: it may). A sum, a percentage or any longer number has to stand
 * in the facts the model was given; money in words ("1,5 mln") cannot be checked, so it waits for a person.
 */
export function replyProblem(reply: string, facts: string): "empty" | "link" | "number" | "promise" | null {
  const text = reply.trim().replace(/(^|[\s("])(?:https:\/\/)?(?:www\.)?tecsecure\.uz(?![\w/@-])/gi, "$1Tecsecure");
  if (text.length < 2) return "empty";
  if (/https?:|www\.|[a-z0-9-]+\.(uz|com|ru|net|org|me)\b/i.test(text)) return "link";
  const known = new Set([...numbersIn(facts), ...COMMON_NUMBERS]);
  if (numbersIn(text).some(number => number.replace(/\D/g, "").length >= 4 && !known.has(number))) return "number";
  for (const match of text.matchAll(MONEY)) {
    if (/^(mln|million|ming|mingta|тыс|млн|thousand)$/i.test(match[2])) return "number";
    if (numbersIn(match[1]).some(number => !known.has(number))) return "number";
  }
  if (PROMISES.some(promise => promise.test(text) && !promise.test(facts))) return "promise";
  return null;
}

/** Uzbek typed on a Russian keyboard has none of its own letters ("Салом, уйимга камера керак"): these words and endings are not Russian. */
const UZBEK_CYRILLIC = /(?<!\p{L})(?:(?:ас)?салом(?:у)?|алайкум|керак(?:ми|мас)?|борми|йук(?:ми)?|канча(?:дан|га)?|канака|кандай|кайси|каерда|качон|нима|неча|нарх(?:и|лари)?|менга|бизга|сизда|сизларда|учун|билан|рахмат|яхши|арзон|киммат|дукон\p{L}*|буюртма\p{L}*|урнат\p{L}*|етказиб|\p{L}+(?:имга|имизга|ингиз|япти|мокчиман|мокчимиз))(?!\p{L})/iu;

/** The language a message is written in, as far as the letters and a few common words tell. */
export function messageLocale(text: string): "uz" | "ru" | "en" {
  if (/[ўқғҳ]/i.test(text) || UZBEK_CYRILLIC.test(text)) return "uz";
  if (/[а-яё]/i.test(text)) return "ru";
  return /\b(the|is|are|how|what|hello|price|need|please|want|do you)\b/i.test(text) ? "en" : "uz";
}

/** A Russian question gets Russian letters back, an English one no Cyrillic; otherwise the next model is asked. */
export function inLanguage(reply: string, locale: "uz" | "ru" | "en"): boolean {
  const cyrillic = (reply.match(/[а-яё]/gi) ?? []).length, latin = (reply.match(/[a-z]/gi) ?? []).length;
  return locale === "ru" ? cyrillic > latin / 3 : locale === "en" ? cyrillic <= latin : true;
}

/** The model's JSON, also when it wraps it in a code fence or adds a word around it. */
export function jsonFrom(text: string): unknown {
  const from = text.indexOf("{"), to = text.lastIndexOf("}");
  if (from < 0 || to <= from) return null;
  try { return JSON.parse(text.slice(from, to + 1)); } catch { return null; }
}

export const THIN_DESCRIPTION = 120;
type ProductTexts = { name: string; description: string; translations: unknown };
export type ContentNeeds = { uz: boolean; ruName: boolean; ruDescription: boolean; enName: boolean; enDescription: boolean };

/** A text stored for a language, or "" when there is none. */
export function storedText(translations: unknown, locale: "ru" | "en", field: "name" | "description"): string {
  const part = translations && typeof translations === "object" ? (translations as Record<string, unknown>)[locale] : null;
  const value = part && typeof part === "object" ? (part as Record<string, unknown>)[field] : null;
  return typeof value === "string" ? value.trim() : "";
}

/** Which texts a product lacks: a very short Uzbek description, or no Russian or English one. */
export function contentNeeds(product: ProductTexts): ContentNeeds {
  return {
    uz: product.description.trim().length < THIN_DESCRIPTION,
    ruName: !storedText(product.translations, "ru", "name"), ruDescription: !storedText(product.translations, "ru", "description"),
    enName: !storedText(product.translations, "en", "name"), enDescription: !storedText(product.translations, "en", "description")
  };
}
export const needsContent = (needs: ContentNeeds) => Object.values(needs).some(Boolean);

/** A price that is almost surely a typing mistake or a placeholder. Amounts are in minor units. */
export function oddPrice(priceMinor: number | null, currency: string): boolean {
  if (priceMinor === null) return false;
  return priceMinor < (currency === "UZS" ? 5_000_00 : currency === "RUB" ? 50_00 : 1_50);
}

const contentText = (min: number, max: number) => z.string().trim().min(min).max(max).nullable().optional();
/** What staff may approve: only these fields, each within what the product form accepts. */
export const contentTextsSchema = z.object({
  uz: contentText(40, 2000), ruName: contentText(2, 200), ruDescription: contentText(20, 2000), enName: contentText(2, 200), enDescription: contentText(20, 2000)
}).strict();
export type ContentTexts = z.infer<typeof contentTextsSchema>;
export const CONTENT_FIELDS = ["uz", "ruName", "ruDescription", "enName", "enDescription"] as const;
