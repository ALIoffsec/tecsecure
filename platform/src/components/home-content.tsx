"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { Fragment } from "react";
import { useSitePreferences } from "./site-preferences";
import { HomeHero, type HeroProduct } from "./home-hero";
import { WorkCarousel } from "./work-carousel";
import { UiIcon } from "./ui-icon";
import { useLearningCatalog } from "./learning-catalog-context";
import { ModuleCard } from "./learning-catalog";
import { ProductCard } from "./product-card";
import { ShowcaseCarousel } from "./showcase-carousel";
import { BrandMarquee } from "./brand-marquee";
import type { PartnerBrands } from "@/lib/partner-brands";
import { journeyCopy } from "@/lib/journey-copy";
import { primaryPhone, telHref } from "@/lib/site-contact";
import { homeCopy } from "@/lib/home-copy";
import { mainServices, monthlyServiceIds, priceFrom, splitTrustFigures, type HomeFacts, type MainServiceId } from "@/lib/home-facts";
import type { ProductCardData } from "@/lib/product-listing";
import { FirstPurchasePromo } from "@/components/first-purchase-promo";
import { HomeServices } from "@/components/home-services";
import type { ServiceCard } from "@/lib/service-catalog";
import { blockText, pickInOrder, type HomeBlockId, type HomeLayout } from "@/lib/home-layout";
import type { ThemePictures } from "@/lib/theme-pictures";
import { useThemed } from "@/components/site-theme/site-theme-sync";

// Shown only with a site theme (admin → Site appearance); the original home page does not download it.
const ThemeHero = dynamic(() => import("./site-theme/theme-hero"));
const ThemeServices = dynamic(() => import("./site-theme/theme-tiles").then(module => module.ThemeServices));
const ThemeCategories = dynamic(() => import("./site-theme/theme-tiles").then(module => module.ThemeCategories));
const noPictures: ThemePictures = { categories: [], services: {} };

const serviceIcons = ["camera", "network", "shield", "toolbox"] as const;

/** What staff entered for one service, as label/value rows; empty values are left out. */
export function serviceFactRows(facts: HomeFacts["services"][keyof HomeFacts["services"]], labels: { price: string; from: string; duration: string; warranty: string }, locale: "uz" | "ru" | "en", serviceId?: MainServiceId): [string, string][] {
  // "250 000 so‘mdan", "от 250 000 сум / мес": the currency and "from" read naturally in each language.
  const from = facts.from ? priceFrom(facts.from, locale, serviceId ? monthlyServiceIds.includes(serviceId) : false) : "";
  return ([[labels.price, from], [labels.duration, facts.duration], [labels.warranty, facts.warranty]] as [string, string][]).filter(([, value]) => value);
}

/** The four main services as the same 01–04 cards the home page uses for its three directions. */
export function MainServiceCards({ facts, carousel = false, ids }: { facts: HomeFacts; carousel?: boolean; ids?: string[] }) {
  const { locale } = useSitePreferences();
  const h = homeCopy[locale];
  // Staff may choose which services the home page shows and in what order; the icon stays with its service.
  const all = mainServices[locale].map((service, index) => ({ service, index }));
  const shown = ids?.length ? ids.map(id => all.find(item => item.service.id === id)).filter((item): item is (typeof all)[number] => Boolean(item)) : all;
  const cards = shown.map(({ service, index }, position) => {
      const rows = serviceFactRows(facts.services[service.id], h, locale, service.id);
      return <Link className="hub-path hub-path-services" href={service.href} key={service.id}>
        <div className="hub-path-top"><span className="hub-icon"><UiIcon name={serviceIcons[index]} size={28} /></span></div>
        <h3>{service.title}</h3><strong>{service.hook}</strong>
        <p>{service.includes.join(" · ")}</p>
        {rows.length > 0 && <p className="hub-path-facts">{rows.map(([label, value]) => <span key={label}>{label}: <b>{value}</b></span>)}</p>}
        <span className="hub-path-action">{h.more}<span aria-hidden="true">→</span></span>
      </Link>;
    });
  return carousel
    ? <ShowcaseCarousel kind="services" label={h.servicesTitle}>{cards}</ShowcaseCarousel>
    : <nav className="hub-paths hub-paths-four" aria-label={h.servicesTitle}>{cards}</nav>;
}

export function HomeContent({ contact, work, products, facts, brands, layout, services = [], themed = false, pictures = noPictures }: {
  contact: Record<string, string>;
  work: { id: string; title: string; description: string; media: unknown }[];
  products: ProductCardData[];
  facts: HomeFacts;
  brands: PartnerBrands;
  layout: HomeLayout;
  /** Services from the database for the small cards; empty keeps the four large cards. */
  services?: ServiceCard[];
  /** A site theme is saved: the page opens with the large first screen. */
  themed?: boolean;
  /** Photos for a theme's service and category tiles. */
  pictures?: ThemePictures;
}) {
  const withTheme = useThemed(themed);
  const { locale, t } = useSitePreferences();
  const c = journeyCopy[locale];
  const h = homeCopy[locale];
  const catalog = useLearningCatalog();
  const phone = primaryPhone(contact.phone);
  const modules = catalog.modules;
  const lessonTotal = modules.reduce((total, module) => total + module.sections.length, 0);
  const defaultCourses = [...modules].sort((a, b) => Number(b.modulePriceTec === 0) - Number(a.modulePriceTec === 0));
  const featuredCourses = pickInOrder(layout.learning.modules, modules, defaultCourses, 8);
  const featuredPaths = pickInOrder(layout.learning.paths, catalog.paths, [], 6);
  const text = (block: HomeBlockId, field: "title" | "note" | "lead" | "primary" | "secondary", fallback: string) => blockText(layout, block, field, locale, fallback);
  // Shop products with a photo, for the hero stack.
  const heroProducts: HeroProduct[] = products.flatMap(product => {
    const image = product.assets.find(asset => asset.mimeType.startsWith("image/"));
    return image ? [{ id: product.id, name: product.name, imageId: image.id }] : [];
  });
  const heroTexts = {
    title: text("hero", "title", h.title),
    highlight: layout.texts.hero?.title?.[locale] ? "" : h.highlight,
    lead: text("hero", "lead", h.lead),
    primary: text("hero", "primary", h.inspect),
    secondary: text("hero", "secondary", h.calculate)
  };
  const trust = splitTrustFigures([[facts.trust.projects, h.projects], [facts.trust.clients, h.clients], [facts.trust.years, h.years], [facts.trust.warranty, h.warrantyLabel]]);
  // Section heads: the title on the left, "See all" on the right; a note shows only when staff wrote one.
  const head = (block: HomeBlockId, title: string, href?: string) => {
    const note = text(block, "note", "");
    return <><div className="home-head"><h2>{title}</h2>{href && <Link className="home-head-link" href={href}>{h.all}<span aria-hidden="true"> →</span></Link>}</div>{note && <p className="home-head-note">{note}</p>}</>;
  };

  // Each block of the home page; staff choose which show and in what order (lib/home-layout.ts).
  const blocks: Record<HomeBlockId, () => React.ReactNode> = {
    hero: () => <HomeHero products={heroProducts} texts={heroTexts} />,
    services: () => <section className="section home-main-services"><div className="container">
      {head("services", text("services", "title", h.servicesTitle), "/services")}
      {services.length > 0
        ? withTheme ? <ThemeServices services={services} label={h.servicesTitle} pictures={pictures} /> : <HomeServices services={services} label={h.servicesTitle} />
        : <MainServiceCards facts={facts} carousel ids={layout.services} />}
    </div></section>,
    learning: () => featuredCourses.length > 0 && <section className="section home-academy"><div className="container">
      {head("learning", text("learning", "title", `${h.academyTitle}: ${modules.length} ${h.courses} · ${lessonTotal} ${h.lessons}`), "/learning")}
      {featuredPaths.length > 0 && <nav className="home-paths-row" aria-label={h.academyTitle}>{featuredPaths.map(path => <Link className="shop-chip" key={path.slug} href={`/learning/paths/${path.slug}`}>{path.title[locale]}</Link>)}</nav>}
      <ShowcaseCarousel kind="courses" label={h.academyTitle}>{featuredCourses.map(module => <ModuleCard key={module.slug} module={module} percent={0} />)}</ShowcaseCarousel>
    </div></section>,
    shop: () => products.length > 0 && <section className="section home-shop"><div className="container">
      {head("shop", text("shop", "title", h.shopTitle), "/products")}
      {withTheme && <ThemeCategories categories={pictures.categories} label={h.shopTitle} />}
      <ShowcaseCarousel kind="products" label={h.shopTitle}>{products.map(({ assets, ...product }) => <ProductCard key={product.id} product={product} assets={assets} />)}</ShowcaseCarousel>
    </div></section>,
    how: () => <section className="section home-how"><div className="container home-how-grid">
      <h2>{text("how", "title", h.howTitle)}</h2>
      <ol className="home-how-steps">{h.howSteps.map(([title, body], index) => <li key={title}><span aria-hidden="true">{index + 1}</span><strong>{title}</strong><p>{body}</p></li>)}</ol>
    </div></section>,
    work: () => work.length > 0 && <section className="section home-portfolio"><div className="container">
      <div className="section-head"><div><span className="eyebrow">{c.portfolioEyebrow}</span><h2>{text("work", "title", t("sitePortfolioTitle"))}</h2></div><p>{text("work", "note", c.portfolioNote)}</p></div>
      <WorkCarousel posts={work} showLink />
    </div></section>,
    trust: () => (trust.numbers.length > 0 || trust.lines.length > 0) && <section className="section home-trust"><div className="container">
      <h2>{text("trust", "title", h.trustTitle)}</h2>
      {trust.numbers.length > 0 && <dl className="home-figures" data-count={trust.numbers.length}>{trust.numbers.map(([value, label]) => <div key={label}><dt>{value}</dt><dd>{label}</dd></div>)}</dl>}
      {trust.lines.map(([label, value]) => <p className="home-figure-line" key={label}>{label}: <b>{value}</b></p>)}
    </div></section>,
    brands: () => <BrandMarquee brands={brands} />,
    contact: () => <section className="section home-contact-section"><div className="container"><div className="hub-contact">
      <div><span className="eyebrow">TECSECURE / {c.details}</span><h2>{text("contact", "title", c.contactTitle)}</h2><p className="muted">{text("contact", "note", c.contactText)}</p></div>
      <div className="journey-actions">
        <Link className="button" href="/contact?mode=callback">{c.callback}</Link>
        <a className="button secondary" href={telHref(phone)}><UiIcon name="phone" />{phone}</a>
        <Link className="text-link" href="/terms">{c.terms}</Link>
      </div>
    </div></div></section>
  };

  // A theme always opens with its own first screen, also when staff switched the original hero off.
  if (withTheme) return <div className="home-page">
    <ThemeHero texts={heroTexts} products={heroProducts} />
    <FirstPurchasePromo picture={pictures.services.camera} />
    {layout.blocks.filter(block => block.enabled && block.id !== "hero").map(block => <Fragment key={block.id}>{blocks[block.id]()}</Fragment>)}
  </div>;

  return <div className="home-page">
    <FirstPurchasePromo />
    {layout.blocks.filter(block => block.enabled).map(block => <Fragment key={block.id}>{blocks[block.id]()}</Fragment>)}
  </div>;
}
