import { z } from "zod";
import { mainServiceIds, type MainServiceId } from "./home-facts";

/**
 * The home page's blocks as staff arrange them: which blocks show, in what order, their own titles in
 * three languages, and which services, courses, paths and products each block lists. Stored as JSON in
 * one SiteSetting (no table); anything missing or broken falls back to the code's defaults.
 */
export const HOME_LAYOUT_KEY = "homeLayout";
/** The market-style home page, top to bottom (spec 2026-12-06): banner, sections, services, shop, learning; work and brands are off until staff switch them on. */
export const homeBlockIds = ["banner", "sections", "services", "shop", "learning", "work", "brands"] as const;
/** Blocks that start switched off (staff may switch them on). */
const offByDefault: readonly string[] = ["work", "brands"];
export type HomeBlockId = (typeof homeBlockIds)[number];
export const textFields = ["title", "note", "lead", "primary", "secondary"] as const;
export type TextField = (typeof textFields)[number];
export type Locale = "uz" | "ru" | "en";

const text3 = z.object({ uz: z.string().max(300).optional(), ru: z.string().max(300).optional(), en: z.string().max(300).optional() }).partial();
const slugList = z.array(z.string().trim().min(1).max(120)).max(24);

export const homeLayoutSchema = z.object({
  blocks: z.array(z.object({ id: z.string(), enabled: z.boolean() })).max(30).default([]),
  texts: z.record(z.string(), z.record(z.string(), text3)).default({}),
  services: z.array(z.string()).max(10).default([]),
  learning: z.object({ modules: slugList.default([]), paths: slugList.default([]) }).default({ modules: [], paths: [] }),
  shop: z.object({ mode: z.enum(["auto", "manual"]).default("auto"), products: slugList.default([]) }).default({ mode: "auto", products: [] }),
  footer: z.object({ tagline: text3.default({}) }).default({ tagline: {} }),
  // One wide card staff fill in; with no picture and no title it is not shown at all. No made-up discounts.
  banner: z.object({ mediaId: z.string().trim().max(64).default(""), href: z.string().trim().max(300).default(""), title: text3.default({}) }).default({ mediaId: "", href: "", title: {} }),
  // The water band above the footer; off means none of its markup, styles or script reach the page.
  footerEffect: z.boolean().default(true)
});

export type HomeLayout = {
  blocks: { id: HomeBlockId; enabled: boolean }[];
  texts: Partial<Record<HomeBlockId, Partial<Record<TextField, Partial<Record<Locale, string>>>>>>;
  services: MainServiceId[];
  learning: { modules: string[]; paths: string[] };
  shop: { mode: "auto" | "manual"; products: string[] };
  footer: { tagline: Partial<Record<Locale, string>> };
  banner: { mediaId: string; href: string; title: Partial<Record<Locale, string>> };
  footerEffect: boolean;
};

export const defaultHomeLayout: HomeLayout = {
  blocks: homeBlockIds.map(id => ({ id, enabled: !offByDefault.includes(id) })),
  texts: {},
  services: [...mainServiceIds],
  learning: { modules: [], paths: [] },
  shop: { mode: "auto", products: [] },
  footer: { tagline: {} },
  banner: { mediaId: "", href: "", title: {} },
  footerEffect: true
};

/** A banner link stays inside the site or goes to a secure address; anything else is dropped. */
export function safeBannerHref(href: string): string {
  const value = href.trim();
  if (/^\/(?!\/)[^\s]*$/.test(value)) return value;
  if (/^https:\/\/[^\s]+$/i.test(value)) return value;
  return "";
}

/** The banner as the home page shows it, or null when staff left it empty. */
export function bannerFor(layout: HomeLayout, locale: Locale): { mediaId: string; href: string; title: string } | null {
  const title = layout.banner.title[locale] || layout.banner.title.uz || "";
  if (!layout.banner.mediaId && !title) return null;
  return { mediaId: layout.banner.mediaId, href: layout.banner.href, title };
}

const unique = <T,>(items: T[]) => [...new Set(items)];
const cleanText = (value: Partial<Record<string, string | undefined>> | undefined) => {
  const out: Partial<Record<Locale, string>> = {};
  for (const locale of ["uz", "ru", "en"] as const) { const text = value?.[locale]?.trim(); if (text) out[locale] = text; }
  return out;
};

/** Brings any stored value into shape: every block exactly once, known ids only, trimmed texts, no repeats. */
export function normalizeHomeLayout(input: z.infer<typeof homeLayoutSchema>): HomeLayout {
  const known = new Set<string>(homeBlockIds);
  const seen = new Set<string>();
  const blocks: HomeLayout["blocks"] = [];
  for (const block of input.blocks) {
    if (!known.has(block.id) || seen.has(block.id)) continue;
    seen.add(block.id);
    blocks.push({ id: block.id as HomeBlockId, enabled: block.enabled });
  }
  // A block added to the code later takes its place from the code's order (after the block it follows there),
  // switched on unless it starts off; so new top blocks land at the top of an older saved layout.
  homeBlockIds.forEach((id, order) => {
    if (seen.has(id)) return;
    const before = homeBlockIds.slice(0, order).reverse().find(other => blocks.some(block => block.id === other));
    const at = before ? blocks.findIndex(block => block.id === before) + 1 : 0;
    blocks.splice(at, 0, { id, enabled: !offByDefault.includes(id) });
  });
  const texts: HomeLayout["texts"] = {};
  for (const [blockId, fields] of Object.entries(input.texts)) {
    if (!known.has(blockId)) continue;
    const entry: Partial<Record<TextField, Partial<Record<Locale, string>>>> = {};
    for (const field of textFields) { const value = cleanText(fields[field]); if (Object.keys(value).length) entry[field] = value; }
    if (Object.keys(entry).length) texts[blockId as HomeBlockId] = entry;
  }
  const services = unique(input.services.filter((id): id is MainServiceId => (mainServiceIds as readonly string[]).includes(id)));
  return {
    blocks,
    texts,
    services: services.length ? services : [...mainServiceIds],
    learning: { modules: unique(input.learning.modules), paths: unique(input.learning.paths) },
    shop: { mode: input.shop.mode, products: unique(input.shop.products) },
    footer: { tagline: cleanText(input.footer.tagline) },
    banner: { mediaId: /^[A-Za-z0-9_-]*$/.test(input.banner.mediaId) ? input.banner.mediaId : "", href: safeBannerHref(input.banner.href), title: cleanText(input.banner.title) },
    footerEffect: input.footerEffect
  };
}

export function parseHomeLayout(raw: string | null | undefined): HomeLayout {
  if (!raw) return defaultHomeLayout;
  try {
    const parsed = homeLayoutSchema.safeParse(JSON.parse(raw));
    return parsed.success ? normalizeHomeLayout(parsed.data) : defaultHomeLayout;
  } catch {
    return defaultHomeLayout;
  }
}

/** A block's own text in this language, or the code's default. */
export function blockText(layout: HomeLayout, block: HomeBlockId, field: TextField, locale: Locale, fallback: string): string {
  return layout.texts[block]?.[field]?.[locale] || fallback;
}

/** The chosen items that still exist, in the chosen order; with none chosen, the default list. */
export function pickInOrder<T extends { slug: string }>(chosen: string[], available: T[], fallback: T[], limit: number): T[] {
  const bySlug = new Map(available.map(item => [item.slug, item]));
  const picked = chosen.map(slug => bySlug.get(slug)).filter((item): item is T => Boolean(item));
  return (picked.length ? picked : fallback).slice(0, limit);
}
