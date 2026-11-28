"use client";

import Link from "next/link";
import { useSitePreferences } from "./site-preferences";
import { HomeHero, type HeroPhoto } from "./home-hero";
import { WorkCarousel } from "./work-carousel";
import { UiIcon } from "./ui-icon";
import { useLearningCatalog } from "./learning-catalog-context";
import { ModuleCard } from "./learning-catalog";
import { ProductCard } from "./product-card";
import { BrandMarquee } from "./brand-marquee";
import type { PartnerBrands } from "@/lib/partner-brands";
import { journeyCopy } from "@/lib/journey-copy";
import { defaultContact } from "@/lib/site-contact";
import { homeCopy } from "@/lib/home-copy";
import { mainServices, type HomeFacts } from "@/lib/home-facts";
import { serviceGuideCopy } from "@/lib/service-journeys";
import type { ProductCardData } from "@/lib/product-listing";

const serviceIcons = ["camera", "network", "shield", "toolbox"] as const;
type FactLabels = { price: string; from: string; duration: string; warranty: string };

/** What staff entered for one service, as label/value rows; empty values are left out. */
export function serviceFactRows(facts: HomeFacts["services"][keyof HomeFacts["services"]], labels: FactLabels, locale: string): [string, string][] {
  const from = facts.from ? (locale === "uz" ? `${facts.from} ${labels.from}` : `${labels.from} ${facts.from}`) : "";
  return ([[labels.price, from], [labels.duration, facts.duration], [labels.warranty, facts.warranty]] as [string, string][]).filter(([, value]) => value);
}

/**
 * The fact rows of every main service, with the rows that are the same for all of them taken out
 * and returned once (shown under the list instead of on every card).
 */
export function splitServiceFacts(facts: HomeFacts, labels: FactLabels, locale: "uz" | "ru" | "en") {
  const rows = mainServices[locale].map(service => serviceFactRows(facts.services[service.id], labels, locale));
  const shared = rows.length > 1
    ? [labels.price, labels.duration, labels.warranty].flatMap(label => {
      const values = rows.map(list => list.find(([name]) => name === label)?.[1] ?? "");
      return values[0] && values.every(value => value === values[0]) ? [[label, values[0]] as [string, string]] : [];
    })
    : [];
  const sharedLabels = new Set(shared.map(([label]) => label));
  return { rows: rows.map(list => list.filter(([label]) => !sharedLabels.has(label))), shared };
}

function SharedFacts({ shared }: { shared: [string, string][] }) {
  if (!shared.length) return null;
  return <p className="ios-footnote">{shared.map(([label, value]) => <span key={label}>{label}: {value}</span>)}</p>;
}

/** The four main services as cards (the Services page). */
export function MainServiceCards({ facts }: { facts: HomeFacts }) {
  const { locale } = useSitePreferences();
  const h = homeCopy[locale];
  const { rows, shared } = splitServiceFacts(facts, h, locale);
  return <>
    <nav className="hub-paths hub-paths-four" aria-label={h.servicesTitle}>{mainServices[locale].map((service, index) =>
      <Link className="hub-path hub-path-services" href={service.href} key={service.id}>
        <div className="hub-path-top"><span className="hub-icon"><UiIcon name={serviceIcons[index]} size={28} /></span></div>
        <h3>{service.title}</h3><strong>{service.hook}</strong>
        <p>{service.includes.join(" · ")}</p>
        {rows[index].length > 0 && <p className="hub-path-facts">{rows[index].map(([label, value]) => <span key={label}>{label}: <b>{value}</b></span>)}</p>}
        <span className="hub-path-action">{h.more}</span>
      </Link>)}
    </nav>
    <SharedFacts shared={shared} />
  </>;
}

/** The four main services as an iOS grouped list (the home page). */
function MainServiceList({ facts }: { facts: HomeFacts }) {
  const { locale } = useSitePreferences();
  const h = homeCopy[locale];
  const { rows, shared } = splitServiceFacts(facts, h, locale);
  return <>
    <ul className="ios-list ios-list-large" aria-label={h.servicesTitle}>{mainServices[locale].map((service, index) =>
      <li key={service.id}><Link className="ios-row" href={service.href}>
        <span className="ios-row-icon"><UiIcon name={serviceIcons[index]} size={20} /></span>
        <span className="ios-row-text"><strong>{service.title}</strong><small>{service.hook}</small></span>
        {rows[index].length > 0 && <span className="ios-row-value">{rows[index].map(([, value]) => value).join(" · ")}</span>}
      </Link></li>)}
    </ul>
    <SharedFacts shared={shared} />
  </>;
}

function SectionHead({ title, note, href, all }: { title: string; note?: string; href?: string; all?: string }) {
  return <div className="ios-section-head">
    <h2>{title}</h2>
    {href && <Link className="ios-see-all" href={href}>{all}</Link>}
    {note && <p>{note}</p>}
  </div>;
}

export function HomeContent({ contact, work, products, facts, brands }: {
  contact: Record<string, string>;
  work: { id: string; title: string; description: string; media: unknown }[];
  products: ProductCardData[];
  facts: HomeFacts;
  brands: PartnerBrands;
}) {
  const { locale, t } = useSitePreferences();
  const c = journeyCopy[locale];
  const h = homeCopy[locale];
  const catalog = useLearningCatalog();
  const phone = (contact.phone || defaultContact.phone).split(/[\n,;|]+/)[0].trim();
  const modules = catalog.modules;
  const lessonTotal = modules.reduce((total, module) => total + module.sections.length, 0);
  const featuredCourses = [...modules].sort((a, b) => Number(b.modulePriceTec === 0) - Number(a.modulePriceTec === 0)).slice(0, 8);
  const trust = ([[facts.trust.projects, h.projects], [facts.trust.years, h.years], [facts.trust.clients, h.clients], [facts.trust.warranty, h.warrantyLabel]] as [string, string][]).filter(([value]) => value);
  // A real photo for the hero: completed work first, then product photos from the shop.
  const workPost = work.find(post => Array.isArray(post.media) && typeof post.media[0] === "string");
  const heroWork: HeroPhoto | null = workPost ? { id: (workPost.media as string[])[0], title: workPost.title } : null;
  const heroProducts: HeroPhoto[] = products.flatMap(product => {
    const image = product.assets.find(asset => asset.mimeType.startsWith("image/"));
    return image ? [{ id: image.id, title: product.name }] : [];
  }).slice(0, 3);
  return <div className="home-page">
    <HomeHero work={heroWork} products={heroProducts} />

    <section className="section home-main-services"><div className="container">
      <SectionHead title={h.servicesTitle} note={h.servicesNote} href="/services" all={h.all} />
      <MainServiceList facts={facts} />
    </div></section>

    {featuredCourses.length > 0 && <section className="section home-academy"><div className="container">
      <SectionHead title={h.academyTitle} note={`${modules.length} ${h.courses} · ${lessonTotal} ${h.lessons}. ${h.academyNote}`} href="/learning" all={h.all} />
      <ul className="ios-hscroll" aria-label={h.academyTitle}>{featuredCourses.map(module => <li key={module.slug}><ModuleCard module={module} percent={0} /></li>)}</ul>
    </div></section>}

    {products.length > 0 && <section className="section home-shop"><div className="container">
      <SectionHead title={h.shopTitle} note={h.shopNote} href="/products" all={h.all} />
      <div className="shop-grid home-shop-grid">{products.map(({ assets, ...product }) => <ProductCard key={product.id} product={product} assets={assets} />)}</div>
    </div></section>}

    <section className="section home-how"><div className="container">
      <SectionHead title={h.howTitle} />
      <ol className="ios-steps">{serviceGuideCopy[locale].steps.map(step => <li key={step}>{step}</li>)}</ol>
    </div></section>

    {work.length > 0 && <section className="section home-portfolio"><div className="container">
      <SectionHead title={t("sitePortfolioTitle")} note={c.portfolioNote} />
      <WorkCarousel posts={work} showLink />
    </div></section>}

    {trust.length > 0 && <section className="section home-trust"><div className="container">
      <SectionHead title={h.trustTitle} />
      <ul className="ios-list ios-list-values">{trust.map(([value, label]) => <li key={label}><div className="ios-row"><span className="ios-row-text"><span>{label}</span></span><strong className="ios-row-value">{value}</strong></div></li>)}</ul>
    </div></section>}

    <BrandMarquee brands={brands} />
    <section className="section home-contact-section"><div className="container"><div className="hub-contact">
      <div><h2>{c.contactTitle}</h2><p className="muted">{c.contactText}</p></div>
      <div className="journey-actions">
        <Link className="button" href="/contact?mode=callback">{c.callback}</Link>
        <a className="button secondary" href={`tel:${phone.replace(/[^\d+]/g, "")}`}><UiIcon name="phone" />{phone}</a>
        <Link className="text-link" href="/terms">{c.terms}</Link>
      </div>
    </div></div></section>
  </div>;
}
