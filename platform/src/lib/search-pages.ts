import { siteCopy } from "@/lib/site-copy";
import type { Locale } from "@/lib/messages";

export type SearchPage = { href: string; title: string; hint: string; group: string };

/**
 * Site pages search can lead to: every link of the menu groups, plus pages that left the menu (the questions
 * on the services page), so taking a link out of the menu never takes it out of search.
 */
export function searchPages(locale: Locale): SearchPage[] {
  const menu = siteCopy[locale].menu;
  const faqTitle = { uz: "Ko‘p beriladigan savollar", ru: "Частые вопросы", en: "Frequently asked questions" }[locale];
  const pages: SearchPage[] = [{ href: "/services#faq", title: faqTitle, hint: menu.services.title, group: "" }];
  const seen = new Set(pages.map(page => page.href));
  for (const group of [menu.services, menu.learning, menu.shop, menu.company, menu.legal]) {
    for (const link of group.links) {
      if (seen.has(link.href)) continue;
      seen.add(link.href);
      pages.push({ href: link.href, title: link.title, hint: link.hint, group: group.title });
    }
  }
  return pages;
}
