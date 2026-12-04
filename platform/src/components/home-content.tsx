"use client";

import Link from "next/link";
import Image from "next/image";
import { Fragment, useEffect, useState } from "react";
import { useSitePreferences } from "./site-preferences";
import { WorkCarousel } from "./work-carousel";
import { UiIcon, type IconName } from "./ui-icon";
import { useLearningCatalog } from "./learning-catalog-context";
import { LearningCardArt } from "./learning-card-art";
import { TecAmount } from "./learning-shared";
import { ProductMedia } from "./product-media";
import { CurrencyPrice } from "./currency-context";
import { addToCart, useCart } from "./cart";
import { ShowcaseCarousel } from "./showcase-carousel";
import { BrandMarquee } from "./brand-marquee";
import { SearchField } from "./search-field";
import type { PartnerBrands } from "@/lib/partner-brands";
import { journeyCopy } from "@/lib/journey-copy";
import { homeCopy } from "@/lib/home-copy";
import { mainServices, monthlyServiceIds, priceFrom, type HomeFacts, type MainServiceId } from "@/lib/home-facts";
import type { ProductCardData } from "@/lib/product-listing";
import { formatMinor } from "@/lib/format";
import { categoryName } from "@/lib/product-i18n";
import { motionOff } from "@/lib/motion";
import { bannerFor, blockText, pickInOrder, type HomeBlockId, type HomeLayout } from "@/lib/home-layout";

const serviceIcons = ["camera", "network", "shield", "toolbox"] as const;

/** What staff entered for one service, as label/value rows; empty values are left out. */
export function serviceFactRows(facts: HomeFacts["services"][keyof HomeFacts["services"]], labels: { price: string; from: string; duration: string; warranty: string }, locale: "uz" | "ru" | "en", serviceId?: MainServiceId): [string, string][] {
  // "250 000 so‘mdan", "от 250 000 сум / мес": the currency and "from" read naturally in each language.
  const from = facts.from ? priceFrom(facts.from, locale, serviceId ? monthlyServiceIds.includes(serviceId) : false) : "";
  return ([[labels.price, from], [labels.duration, facts.duration], [labels.warranty, facts.warranty]] as [string, string][]).filter(([, value]) => value);
}

/** The four main services as the same 01–04 cards the services page uses. */
export function MainServiceCards({ facts, carousel = false, ids }: { facts: HomeFacts; carousel?: boolean; ids?: string[] }) {
  const { locale } = useSitePreferences();
  const h = homeCopy[locale];
  const all = mainServices[locale].map((service, index) => ({ service, index }));
  const shown = ids?.length ? ids.map(id => all.find(item => item.service.id === id)).filter((item): item is (typeof all)[number] => Boolean(item)) : all;
  const cards = shown.map(({ service, index }) => {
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

const words = {
  uz: { search: "Qidirish", go: "Qidirish", sections: "Bo‘limlar", all: "Hammasi", services: "Ko‘p so‘raladigan xizmatlar", shop: "Do‘kondan", learning: "Ta’lim", from: "dan", request: "Ariza qoldirish", addToCart: "Savatga qo‘shish", inCart: "Savatda", free: "Bepul", tiles: { services: "Xizmatlar", learning: "Ta’lim", shop: "Do‘kon", certs: "Sertifikatlar" }, try: "Masalan" },
  ru: { search: "Поиск", go: "Найти", sections: "Разделы", all: "Все", services: "Популярные услуги", shop: "Из магазина", learning: "Обучение", from: "от", request: "Оставить заявку", addToCart: "В корзину", inCart: "В корзине", free: "Бесплатно", tiles: { services: "Услуги", learning: "Обучение", shop: "Магазин", certs: "Сертификаты" }, try: "Например" },
  en: { search: "Search", go: "Search", sections: "Sections", all: "All", services: "Popular services", shop: "From the shop", learning: "Learning", from: "from", request: "Request", addToCart: "Add to cart", inCart: "In cart", free: "Free", tiles: { services: "Services", learning: "Learning", shop: "Shop", certs: "Certificates" }, try: "Try" }
} as const;

type DbService = { id: string; slug: string; name: string; startingPriceMinor: number | null; currency: string };

/** The wide search under the top row: real catalogue names rotate in the placeholder; it stays at the top on scroll. */
function HomeSearch({ examples }: { examples: string[] }) {
  const { locale } = useSitePreferences();
  const w = words[locale];
  const [index, setIndex] = useState(0);
  useEffect(() => {
    // The hint changes without any movement, and not at all while motion is off.
    if (examples.length < 2 || motionOff()) return;
    const timer = window.setInterval(() => setIndex(value => (value + 1) % examples.length), 3500);
    return () => window.clearInterval(timer);
  }, [examples.length]);
  const hint = examples.length ? `${examples[index % examples.length]}…` : w.search;
  return <div className="home-search-wrap">
    <form className="home-search" action="/search" role="search">
      <SearchField id="home-search" placeholder={hint} />
      <button className="home-search-go" type="submit" aria-label={w.go}><span aria-hidden="true">→</span></button>
    </form>
  </div>;
}

function SectionHead({ title, href, all }: { title: string; href?: string; all?: string }) {
  return <div className="home-row-head"><h2>{title}</h2>{href && all && <Link className="home-row-all" href={href}>{all} <span aria-hidden="true">›</span></Link>}</div>;
}

/** A product on a white tile: the real photo at its own shape, name, price and "+" for the cart. */
function HomeProductTile({ product }: { product: ProductCardData }) {
  const { locale } = useSitePreferences();
  const w = words[locale];
  const inCart = useCart().some(line => line.productId === product.id);
  const outOfStock = product.stockStatus === "OUT_OF_STOCK";
  const href = `/products/${product.slug}`;
  return <article className="home-product">
    <Link className="home-product-media" href={href} tabIndex={-1} aria-hidden="true">
      <ProductMedia assets={product.assets} title={product.name} slug={product.slug} categorySlug={product.category?.slug} />
    </Link>
    <Link className="home-product-name" href={href}>{product.name}</Link>
    <div className="home-product-foot">
      <span className="home-product-price">{product.priceMinor !== null ? <CurrencyPrice amountMinor={product.priceMinor} currency={product.currency} /> : null}</span>
      {inCart
        ? <Link className="home-plus is-done" href="/cart" aria-label={`${w.inCart}: ${product.name}`}><UiIcon name="check" size={18} /></Link>
        : <button type="button" className="home-plus" disabled={outOfStock || product.priceMinor === null} aria-label={`${w.addToCart}: ${product.name}`}
          onClick={() => addToCart({ productId: product.id, name: product.name, slug: product.slug, categorySlug: product.category?.slug })}><UiIcon name="plus" size={18} /></button>}
    </div>
  </article>;
}

export function HomeContent({ work, products, facts, brands, layout, services = [] }: {
  contact?: Record<string, string>;
  work: { id: string; title: string; description: string; media: unknown }[];
  products: ProductCardData[];
  facts: HomeFacts;
  brands: PartnerBrands;
  layout: HomeLayout;
  services?: DbService[];
}) {
  const { locale, t } = useSitePreferences();
  const w = words[locale];
  const c = journeyCopy[locale];
  const catalog = useLearningCatalog();
  const modules = catalog.modules;
  const defaultCourses = [...modules].sort((a, b) => Number(b.modulePriceTec === 0) - Number(a.modulePriceTec === 0));
  const courses = pickInOrder(layout.learning.modules, modules, defaultCourses, 4);
  const text = (block: HomeBlockId, fallback: string) => blockText(layout, block, "title", locale, fallback);
  const banner = bannerFor(layout, locale);
  const main = layout.services.map(id => mainServices[locale].find(service => service.id === id)).filter((service): service is (typeof mainServices)["uz"][number] => Boolean(service));
  const requestHref = (topic: string) => `/contact?topic=${encodeURIComponent(topic)}`;
  // The search hint shows short, general words from the real catalogue: shop categories, course titles and
  // brands ("Kamera", "Linux asoslari"); long model names are left out rather than cut.
  const short = (name: string | null | undefined): name is string => Boolean(name && name.length <= 24);
  const categories = [...new Set(products.map(product => product.category ? categoryName(product.category.name, locale) : null).filter(short))];
  const courseTitles = courses.map(module => module.title[locale]).filter(short);
  const brandNames = [...new Set(products.map(product => product.brand).filter(short))];
  const examples = [...new Set(Array.from({ length: 6 }, (_, index) => [categories[index], courseTitles[index], brandNames[index]]).flat().filter(short))].slice(0, 6);

  const tiles: { href: string; label: string; icon: IconName; tone: string }[] = [
    { href: "/services", label: w.tiles.services, icon: "toolbox", tone: "blue" },
    { href: "/learning", label: w.tiles.learning, icon: "book", tone: "violet" },
    { href: "/products", label: w.tiles.shop, icon: "box", tone: "orange" },
    { href: "/learning/certifications", label: w.tiles.certs, icon: "shield", tone: "green" }
  ];

  const blocks: Record<HomeBlockId, () => React.ReactNode> = {
    banner: () => banner && <section className="home-row"><div className="container">
      {(() => {
        const inner = <>
          {banner.mediaId && <span className="home-banner-media"><Image src={`/api/media/${banner.mediaId}`} alt="" fill sizes="(max-width: 1240px) 100vw, 1200px" priority /></span>}
          {banner.title && <strong className="home-banner-title">{banner.title}</strong>}
        </>;
        const className = `home-banner${banner.mediaId ? " has-media" : ""}`;
        return banner.href
          ? (banner.href.startsWith("/") ? <Link className={className} href={banner.href}>{inner}</Link> : <a className={className} href={banner.href} rel="noopener">{inner}</a>)
          : <div className={className}>{inner}</div>;
      })()}
    </div></section>,
    sections: () => <section className="home-row"><div className="container">
      <SectionHead title={text("sections", w.sections)} href="/search" all={w.all} />
      <nav className="home-tiles" aria-label={w.sections}>{tiles.map(tile => <Link className="home-tile" href={tile.href} key={tile.href}>
        <span className={`home-tile-icon tone-${tile.tone}`} aria-hidden="true"><UiIcon name={tile.icon} size={26} /></span>
        <span className="home-tile-label">{tile.label}</span>
      </Link>)}</nav>
    </div></section>,
    services: () => (main.length > 0 || services.length > 0) && <section className="home-row"><div className="container">
      <SectionHead title={text("services", w.services)} href="/services" all={w.all} />
      {main.length > 0 && <div className="home-service-grid">{main.map(service => {
        const index = mainServices[locale].findIndex(item => item.id === service.id);
        const from = priceFrom(facts.services[service.id]?.from ?? "", locale, monthlyServiceIds.includes(service.id));
        return <article className="home-service" key={service.id}>
          <Link className="home-service-link" href={service.href}>
            <span className="home-service-icon" aria-hidden="true"><UiIcon name={serviceIcons[index] ?? "toolbox"} size={24} /></span>
            <strong>{service.title}</strong>
            {from && <span className="home-service-price">{from}</span>}
          </Link>
          <Link className="home-plus" href={requestHref(service.title)} aria-label={`${w.request}: ${service.title}`}><UiIcon name="plus" size={18} /></Link>
        </article>;
      })}</div>}
      {services.length > 0 && <ul className="home-service-list">{services.map(service => <li key={service.id}>
        <Link className="home-service-row" href={`/services/${service.slug}`}>
          <span className="home-service-row-name">{service.name}</span>
          {service.startingPriceMinor !== null && <span className="home-service-price">{locale === "uz" ? `${formatMinor(service.startingPriceMinor, service.currency, locale)}dan` : `${w.from} ${formatMinor(service.startingPriceMinor, service.currency, locale)}`}</span>}
        </Link>
        <Link className="home-plus" href={requestHref(service.name)} aria-label={`${w.request}: ${service.name}`}><UiIcon name="plus" size={18} /></Link>
      </li>)}</ul>}
    </div></section>,
    shop: () => products.length > 0 && <section className="home-row"><div className="container">
      <SectionHead title={text("shop", w.shop)} href="/products" all={w.all} />
      <div className="home-scroll home-products">{products.map(product => <HomeProductTile key={product.id} product={product} />)}</div>
    </div></section>,
    learning: () => courses.length > 0 && <section className="home-row"><div className="container">
      <SectionHead title={text("learning", w.learning)} href="/learning" all={w.all} />
      <div className="home-scroll home-courses">{courses.map(module => <Link className="home-course" href={`/learning/${module.slug}`} key={module.slug}>
        <span className="home-course-cover"><LearningCardArt category={module.category} slug={module.slug} title={module.title[locale]} /></span>
        <strong>{module.title[locale]}</strong>
        <span className="home-course-price">{module.modulePriceTec === 0 ? w.free : <TecAmount amount={module.modulePriceTec} />}</span>
      </Link>)}</div>
    </div></section>,
    work: () => work.length > 0 && <section className="home-row"><div className="container">
      <SectionHead title={text("work", t("sitePortfolioTitle"))} href="/work" all={w.all} />
      <p className="muted">{blockText(layout, "work", "note", locale, c.portfolioNote)}</p>
      <WorkCarousel posts={work} showLink />
    </div></section>,
    brands: () => <BrandMarquee brands={brands} />
  };

  return <div className="home-page home-market">
    <h1 className="sr-only">{homeCopy[locale].title} {homeCopy[locale].highlight}</h1>
    <HomeSearch examples={examples} />
    {layout.blocks.filter(block => block.enabled).map(block => <Fragment key={block.id}>{blocks[block.id]()}</Fragment>)}
  </div>;
}
