import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { SEO_RU_BASE, SEO_UZ_BASE, seoPagesRu, seoPagesUz, type SeoPage } from "@/lib/seo-pages";
import { telHref } from "@/lib/site-contact";
import { formatNumber } from "@/lib/format";
import { isPreviewMode } from "@/lib/preview-mode";
import { prisma } from "@/lib/prisma";
import { seoGuides } from "@/lib/seo-guides";
import { siteContact } from "@/lib/site-contact-server";
import { siteOrigin } from "@/lib/site-origin";
import { SITE_OG_IMAGE, businessAddress } from "@/lib/structured-data";
import { SeoLocale } from "./growth-pages";

type Language = "uz" | "ru";
const pagesOf = (language: Language) => language === "uz" ? seoPagesUz : seoPagesRu;
const baseOf = (language: Language) => language === "uz" ? SEO_UZ_BASE : SEO_RU_BASE;
const otherOf = (language: Language): Language => language === "uz" ? "ru" : "uz";

export function seoMetadata(language: Language, slug: string): Metadata {
  const page = pagesOf(language).find(item => item.slug === slug);
  if (!page) return {};
  const here = `${baseOf(language)}/${page.slug}`;
  const there = `${baseOf(otherOf(language))}/${page.twin}`;
  return {
    title: { absolute: page.title },
    description: page.description,
    alternates: { canonical: here, languages: { [language]: here, [otherOf(language)]: there } },
    openGraph: { title: page.title, description: page.description, type: "website", locale: language === "uz" ? "uz_UZ" : "ru_RU", url: here, images: [SITE_OG_IMAGE] }
  };
}

const words = {
  uz: { from: "Boshlang‘ich narx", perMonth: "oyiga", currency: "so‘m", final: "Yakuniy narx obyekt ko‘rilib, ish hajmi kelishilgach yozma beriladi.", price: "Narx nimaga bog‘liq", guide: "Buyurtmadan oldin bilib oling", more: "Shu mavzuda" },
  ru: { from: "Начальная цена", perMonth: "в месяц", currency: "сум", final: "Итоговую цену даём письменно после осмотра объекта и согласования объёма работ.", price: "От чего зависит цена", guide: "Что полезно знать до заказа", more: "По теме" }
};

/** The starting price staff set for the service; nothing is shown until they set one. */
async function startingPrice(serviceSlug: string | null) {
  if (!serviceSlug || isPreviewMode) return null;
  const service = await prisma.service.findFirst({ where: { slug: serviceSlug, status: "PUBLISHED", availability: true }, select: { startingPriceMinor: true, currency: true, pricingType: true } });
  return service && service.startingPriceMinor ? { amount: service.startingPriceMinor / 100, currency: service.currency, monthly: service.pricingType === "MONTHLY" } : null;
}

/** Rendered on the server in a fixed language, so search engines read the same words a visitor does. */
export async function SeoLanding({ language, slug }: { language: Language; slug: string }) {
  const { phone } = await siteContact();
  const page: SeoPage | undefined = pagesOf(language).find(item => item.slug === slug);
  if (!page) notFound();
  const origin = siteOrigin();
  const w = words[language];
  const guide = seoGuides[page.slug];
  const price = await startingPrice(page.serviceSlug);
  const structuredData = [
    { "@context": "https://schema.org", "@type": "Service", name: page.serviceName, description: page.description, areaServed: { "@type": "City", name: language === "uz" ? "Toshkent" : "Ташкент" }, provider: { "@type": "LocalBusiness", name: "Tecsecure", url: origin, telephone: phone, address: businessAddress(language) }, ...(price ? { offers: { "@type": "Offer", url: `${origin}${baseOf(language)}/${page.slug}`, priceSpecification: { "@type": "PriceSpecification", minPrice: price.amount, priceCurrency: price.currency } } } : {}) },
    { "@context": "https://schema.org", "@type": "FAQPage", mainEntity: page.faq.map(item => ({ "@type": "Question", name: item.q, acceptedAnswer: { "@type": "Answer", text: item.a } })) }
  ];
  const others = pagesOf(language).filter(item => item.slug !== slug);
  return <article className="container page-shell seo-landing" lang={language}>
    <SeoLocale language={language} />
    <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(structuredData).replace(/</g, "\\u003c") }} />
    <span className="eyebrow">Tecsecure</span>
    <h1 className="page-title">{page.heading}</h1>
    <p className="page-intro">{page.intro}</p>
    {price && <p><strong>{w.from}: {formatNumber(price.amount)} {price.currency === "UZS" ? w.currency : price.currency}{price.monthly ? ` ${w.perMonth}` : ""}.</strong> {w.final}</p>}
    <div className="hero-actions">
      <Link className="button" href={`/request-service?context=${encodeURIComponent(page.serviceName)}`}>{page.cta}</Link>
      <a className="button secondary" href={telHref(phone)}>{phone}</a>
    </div>
    <div className="seo-grid">
      <section className="panel-card"><h2>{page.includesTitle}</h2><ul>{page.includes.map(item => <li key={item}>{item}</li>)}</ul></section>
      <section className="panel-card"><h2>{page.stepsTitle}</h2><ol>{page.steps.map(item => <li key={item}>{item}</li>)}</ol></section>
    </div>
    {guide && <>
      <section className="panel-card"><h2>{w.price}</h2><ul>{guide.price.map(item => <li key={item}>{item}</li>)}</ul></section>
      <section className="seo-guide">
        <h2>{w.guide}</h2>
        {guide.guide.map(item => <div key={item.title}><h3>{item.title}</h3><p>{item.text}</p></div>)}
      </section>
      <nav className="seo-others" aria-label={w.more}>{guide.links.map(item => <Link className="shop-chip" href={item.href} key={item.href}>{item.title}</Link>)}</nav>
    </>}
    <section className="seo-faq">
      <h2>{language === "uz" ? "Ko‘p beriladigan savollar" : "Частые вопросы"}</h2>
      {page.faq.map(item => <details className="panel-card" key={item.q}><summary>{item.q}</summary><p>{item.a}</p></details>)}
    </section>
    <nav className="seo-others" aria-label={language === "uz" ? "Boshqa xizmatlar" : "Другие услуги"}>
      {language === "ru" && <Link className="shop-chip" href="/ru">Все направления</Link>}
      {others.map(item => <Link className="shop-chip" href={`${baseOf(language)}/${item.slug}`} key={item.slug}>{item.serviceName}</Link>)}
      <Link className="shop-chip" href={`${baseOf(otherOf(language))}/${page.twin}`} hrefLang={otherOf(language)}>{language === "uz" ? "Русский" : "O‘zbekcha"}</Link>
    </nav>
  </article>;
}
