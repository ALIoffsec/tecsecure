import { Prisma } from "@prisma/client";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { AiError } from "@/lib/ai-provider";
import { CONTENT_FIELDS, contentNeeds, needsContent, oddPrice, storedText, unknownNumbers, type ContentNeeds, type ContentTexts } from "@/lib/ai-rules";
import { askAi, cleanAiRecords, loadAiSettings } from "@/lib/ai-server";

/** Waiting texts stop new ones: a pile nobody reads only spends the quota. */
const MAX_WAITING = 60;
const STEP_MS = 90_000;
const HOUR = 60 * 60 * 1000;

/** What a draft holds: the new texts, the texts they were written from, and numbers nobody has confirmed. */
export type ContentPayload = { name: string; slug: string; texts: ContentTexts; before: ContentTexts; warnings: string[] };

const fieldText: Record<keyof ContentNeeds, string> = {
  uz: "product description in Uzbek (Latin letters, with ‘ in o‘ and g‘)",
  ruName: "product name in Russian", ruDescription: "product description in Russian",
  enName: "product name in English", enDescription: "product description in English"
};

const system = `You write the product texts of Tecsecure, a shop of CCTV, network and security equipment in Uzbekistan. Buyers are home owners, shop owners and installers.

Write only the fields listed under NEEDED. Everything you state must come from PRODUCT. Never add a feature, number, standard, warranty, package content or country that is not there; with little data write a short text rather than a guess. Keep model names, brands and technical values exactly as given.

A description has 2 to 4 plain sentences, about 200 to 500 characters: what it is, what it suits, and the facts that matter when choosing. No headings, lists, markdown, prices, superlatives or calls to buy. If PRODUCT already has a good description in another language, translate its meaning naturally instead of writing a new one. Translate only the ordinary words in a product name.

Reply with one JSON object that has exactly the NEEDED fields as strings.`;

const clean = (value: unknown) => typeof value === "string" ? value.trim() : "";

/** The next of Tecsecure's own published products that lacks a text and was never prepared, most viewed first. */
async function nextProduct() {
  const done = (await prisma.aiDraft.findMany({ where: { agent: "CONTENT" }, select: { targetId: true } })).map(row => row.targetId);
  for (let skip = 0; ; skip += 100) {
    const rows = await prisma.product.findMany({
      where: { status: "PUBLISHED", shopId: null, id: { notIn: done } }, orderBy: [{ viewCount: "desc" }, { id: "asc" }], skip, take: 100,
      select: { id: true, name: true, slug: true, brand: true, model: true, description: true, specifications: true, translations: true, category: { select: { name: true } } }
    });
    const found = rows.find(row => needsContent(contentNeeds(row)));
    if (found) return found;
    if (rows.length < 100) return null;
  }
}

/** Prepares the texts of one product for staff to approve. Returns false when there is nothing left to do. */
export async function prepareNextProduct(): Promise<boolean> {
  const settings = await loadAiSettings();
  const product = await nextProduct();
  if (!product) return false;
  const needs = contentNeeds(product);
  const wanted = CONTENT_FIELDS.filter(field => needs[field]);
  const before: ContentTexts = {
    uz: product.description, ruName: storedText(product.translations, "ru", "name"), ruDescription: storedText(product.translations, "ru", "description"),
    enName: storedText(product.translations, "en", "name"), enDescription: storedText(product.translations, "en", "description")
  };
  const source = JSON.stringify({
    name: product.name, brand: product.brand, model: product.model, category: product.category?.name, specifications: product.specifications,
    descriptionUz: product.description, nameRu: before.ruName || undefined, descriptionRu: before.ruDescription || undefined, nameEn: before.enName || undefined, descriptionEn: before.enDescription || undefined
  }).slice(0, 9000);
  const answer = await askAi("CONTENT", settings, {
    system, user: `PRODUCT\n${source}\n\nNEEDED\n${wanted.map(field => `${field}: ${fieldText[field]}`).join("\n")}`,
    schema: { type: "object", additionalProperties: false, required: wanted, properties: Object.fromEntries(wanted.map(field => [field, { type: "string" }])) },
    check: z.record(z.string(), z.unknown())
  });
  const texts: ContentTexts = Object.fromEntries(wanted.map(field => [field, clean(answer[field])]).filter(([, text]) => text));
  // A new Uzbek text no longer than the old one is no improvement.
  if (texts.uz && texts.uz.length <= product.description.trim().length) delete texts.uz;
  const payload: ContentPayload = { name: product.name, slug: product.slug, texts, before, warnings: unknownNumbers(Object.values(texts).join("\n"), [source]) };
  await prisma.aiDraft.create({ data: { agent: "CONTENT", targetId: product.id, status: Object.keys(texts).length ? "PENDING" : "NONE", payload: payload as unknown as Prisma.InputJsonValue } });
  return true;
}

let nextAt = 0;
let cleanAt = 0;
/** The worker's step: at most one product every minute and a half, resting when done, full or out of quota. */
export async function runContentRound(now = Date.now()): Promise<void> {
  if (now >= cleanAt) { cleanAt = now + 6 * HOUR; await cleanAiRecords(now); }
  if (now < nextAt) return;
  nextAt = now + STEP_MS;
  if (!(await loadAiSettings()).content) return;
  if (await prisma.aiDraft.count({ where: { agent: "CONTENT", status: "PENDING" } }) >= MAX_WAITING) return;
  try {
    if (!(await prepareNextProduct())) nextAt = now + HOUR;
  } catch (error) {
    nextAt = now + (error instanceof AiError && error.kind !== "failed" && error.kind !== "busy" ? HOUR : 10 * 60 * 1000);
    if (!(error instanceof AiError && (error.kind === "daily-limit" || error.kind === "no-key"))) throw error;
  }
}

export type ContentReport = { total: number; thin: number; noRussian: number; noEnglish: number; noPrice: number; noPhoto: number; odd: { id: string; name: string; slug: string; priceMinor: number; currency: string }[] };

/** What is missing in the catalogue, counted by plain rules without the model. */
export async function contentReport(): Promise<ContentReport> {
  const rows = await prisma.product.findMany({ where: { status: "PUBLISHED", shopId: null }, select: { id: true, name: true, slug: true, description: true, translations: true, priceMinor: true, currency: true, media: true } });
  const report: ContentReport = { total: rows.length, thin: 0, noRussian: 0, noEnglish: 0, noPrice: 0, noPhoto: 0, odd: [] };
  for (const row of rows) {
    const needs = contentNeeds(row);
    if (needs.uz) report.thin++;
    if (needs.ruName || needs.ruDescription) report.noRussian++;
    if (needs.enName || needs.enDescription) report.noEnglish++;
    if (row.priceMinor === null) report.noPrice++;
    else if (oddPrice(row.priceMinor, row.currency) && report.odd.length < 50) report.odd.push({ id: row.id, name: row.name, slug: row.slug, priceMinor: row.priceMinor, currency: row.currency });
    if (!Array.isArray(row.media) || row.media.length === 0) report.noPhoto++;
  }
  return report;
}

export type ApplyResult = "ok" | "missing" | "changed" | "empty";

/** Puts approved texts on the product, unless someone edited those texts after the draft was written. */
export async function applyContent(draftId: string, actorId: string, edited?: ContentTexts): Promise<ApplyResult> {
  return prisma.$transaction(async tx => {
    const draft = await tx.aiDraft.findFirst({ where: { id: draftId, agent: "CONTENT", status: "PENDING" } });
    const product = draft ? await tx.product.findUnique({ where: { id: draft.targetId }, select: { id: true, name: true, description: true, translations: true, shopId: true } }) : null;
    if (!draft || !product || product.shopId) return "missing";
    const { texts: written, before } = draft.payload as unknown as ContentPayload;
    const source = edited ?? written;
    const texts: ContentTexts = Object.fromEntries(CONTENT_FIELDS.filter(field => written[field] && source[field]).map(field => [field, source[field]]));
    if (!Object.keys(texts).length) return "empty";
    const current: ContentTexts = {
      uz: product.description, ruName: storedText(product.translations, "ru", "name"), ruDescription: storedText(product.translations, "ru", "description"),
      enName: storedText(product.translations, "en", "name"), enDescription: storedText(product.translations, "en", "description")
    };
    const stale = CONTENT_FIELDS.some(field => texts[field] && (current[field] ?? "") !== (before[field] ?? ""));
    // Claimed first, so two people pressing at once apply it once.
    const claimed = await tx.aiDraft.updateMany({ where: { id: draftId, status: "PENDING" }, data: { status: stale ? "STALE" : "APPLIED", decidedById: actorId, decidedAt: new Date() } });
    if (!claimed.count) return "missing";
    if (stale) return "changed";
    const stored = product.translations && typeof product.translations === "object" && !Array.isArray(product.translations) ? product.translations as Record<string, unknown> : {};
    const merged = (locale: "ru" | "en", name?: string | null, description?: string | null) => {
      const own = stored[locale] && typeof stored[locale] === "object" ? stored[locale] as Record<string, unknown> : {};
      return name || description ? { ...own, ...(name ? { name } : {}), ...(description ? { description } : {}) } : stored[locale];
    };
    const translations = Object.fromEntries(Object.entries({ ...stored, ru: merged("ru", texts.ruName, texts.ruDescription), en: merged("en", texts.enName, texts.enDescription) }).filter(([, value]) => value !== undefined));
    await tx.product.update({ where: { id: product.id }, data: { ...(texts.uz ? { description: texts.uz } : {}), translations: translations as Prisma.InputJsonValue } });
    await tx.auditLog.create({ data: { actorId, action: "PRODUCT_TEXTS_FROM_AI", entity: "Product", entityId: product.id, metadata: { draftId, fields: Object.keys(texts), before: Object.fromEntries(Object.keys(texts).map(field => [field, before[field as keyof ContentTexts] ?? null])) } } });
    return "ok";
  });
}
