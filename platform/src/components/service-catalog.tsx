"use client";

import Link from "next/link";
import { useEffect, useMemo, useState, type ReactNode } from "react";
import { useSitePreferences } from "./site-preferences";
import { UiIcon, type IconName } from "./ui-icon";
import { SiteDialog } from "./site-dialog";
import { AddServiceButton, addServiceToCart, refreshServiceCart, ServiceCartBar, ServiceStartingPrice, ServiceStepper, useServiceCart } from "./service-cart";
import { FirstPurchasePromo } from "./first-purchase-promo";
import { mainServices } from "@/lib/home-facts";
import { servicePriceWarning } from "@/lib/service-order-rules";
import { serviceCategories, serviceCategoryLabels, serviceDetailsHref, serviceText, shortDescription, SPECIALIST_CALL_SLUG, type ServiceCard } from "@/lib/service-catalog";
import { orderedCategories, searchServices, serviceFaq, serviceIncludes, serviceProblems, serviceTools, solveOutcome } from "@/lib/service-page";

const icons = new Set<IconName>(["camera", "network", "shield", "toolbox", "monitor", "server", "settings", "phone", "cloud", "clock", "clipboard"]);
const iconOf = (icon: string | null): IconName => (icon && icons.has(icon as IconName) ? icon as IconName : "toolbox");

/** The SEO landing pages in Russian, keyed by their Uzbek path, so "Full page" opens the right language. */
const ruPaths = Object.fromEntries(mainServices.uz.map((service, index) => [service.href, mainServices.ru[index]?.href ?? service.href]));

const words = {
  uz: {
    intro: ["Kamera, internet yoki kompyuter muammosi?", "Xizmatni tanlang\u00a0— mutaxassis keladi."], search: "Xizmatni qidirish", all: "Hammasi",
    list: "Xizmatlar", perMonth: "/ oy", noMatch: "Bunday xizmat topilmadi. Mutaxassis chaqiring — u ko‘rib, nima kerakligini aytadi.", empty: "Hozircha xizmatlar qo‘shilmagan.",
    solve: "Nimani hal qilamiz", solveHint: "Muammoni bosing — mos xizmat savatga qo‘shiladi.", added: (name: string) => `Savatga qo‘shildi: ${name}.`, already: (name: string) => `Savatda bor: ${name}.`,
    addCall: "Mutaxassis chaqirishni ham qo‘shish", faq: "Ko‘p beriladigan savollar", tools: "Foydali vositalar",
    includes: "Nimalar kiradi", fullPage: "To‘liq sahifa", open: "Batafsil"
  },
  ru: {
    intro: ["Проблема с камерами, интернетом или компьютером?", "Выберите услугу\u00a0— приедет специалист."], search: "Поиск услуги", all: "Все",
    list: "Услуги", perMonth: "/ мес.", noMatch: "Такой услуги не нашлось. Вызовите специалиста — он посмотрит и скажет, что нужно.", empty: "Услуги пока не добавлены.",
    solve: "Что решаем", solveHint: "Нажмите на проблему — подходящая услуга добавится в корзину.", added: (name: string) => `Добавлено в корзину: ${name}.`, already: (name: string) => `Уже в корзине: ${name}.`,
    addCall: "Добавить и вызов специалиста", faq: "Частые вопросы", tools: "Полезные инструменты",
    includes: "Что входит", fullPage: "Полная страница", open: "Подробнее"
  },
  en: {
    intro: ["Trouble with cameras, the internet or a computer?", "Pick a service and a specialist comes."], search: "Search services", all: "All",
    list: "Services", perMonth: "/ month", noMatch: "No such service. Call a specialist: they will look and tell you what is needed.", empty: "No services have been added yet.",
    solve: "What we solve", solveHint: "Tap a problem and the matching service goes into the cart.", added: (name: string) => `Added to the cart: ${name}.`, already: (name: string) => `Already in the cart: ${name}.`,
    addCall: "Also add a specialist call", faq: "Frequently asked questions", tools: "Useful tools",
    includes: "What is included", fullPage: "Full page", open: "Details"
  }
} as const;

const cartLine = (service: ServiceCard) => ({ serviceId: service.id, name: service.name, slug: service.slug, priceMinor: service.startingPriceMinor });

function Media({ service, size }: { service: ServiceCard; size: number }) {
  return service.imageId
    ? <img className="svc-media" src={`/api/media/${service.imageId}`} alt="" width={size} height={size} loading="lazy" decoding="async" />
    : <span className="svc-media is-icon" aria-hidden="true"><UiIcon name={iconOf(service.icon)} size={Math.round(size * 0.45)} /></span>;
}

function Price({ service }: { service: ServiceCard }) {
  const { locale } = useSitePreferences();
  return <span className="svc-price">
    <ServiceStartingPrice priceMinor={service.startingPriceMinor} />
    {service.pricingType === "MONTHLY" && service.startingPriceMinor !== null && <small> {words[locale].perMonth}</small>}
  </span>;
}

/**
 * Opens the details in place. It is a real link to the service's page, so search engines can follow it and a
 * visitor can open it in a new tab.
 */
function ServiceOpenLink({ service, onOpen, children }: { service: ServiceCard; onOpen: (service: ServiceCard) => void; children: ReactNode }) {
  const { locale } = useSitePreferences();
  return <a className="svc-row-open" href={serviceDetailsHref(service, ruPaths, locale)} aria-haspopup="dialog" onClick={(event) => {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    onOpen(service);
  }}>{children}</a>;
}

/** One service: the card opens the details; "+" only puts it in the cart. */
function ServiceRow({ service, onOpen }: { service: ServiceCard; onOpen: (service: ServiceCard) => void }) {
  const { locale } = useSitePreferences();
  const text = serviceText(service, locale);
  return <article className="svc-row">
    <ServiceOpenLink service={service} onOpen={onOpen}>
      <Media service={service} size={60} />
      <span className="svc-row-text">
        <strong>{text.name}</strong>
        <span className="svc-row-note">{shortDescription(text.description, 90)}</span>
        <Price service={service} />
      </span>
    </ServiceOpenLink>
    <ServiceStepper service={cartLine(service)} />
  </article>;
}

/** Details: a sheet from the bottom on phones, a dialog on computers. */
function ServiceDetails({ service, onClose }: { service: ServiceCard; onClose: () => void }) {
  const { locale } = useSitePreferences();
  const w = words[locale];
  const text = serviceText(service, locale);
  const { lead, items } = serviceIncludes(text.description);
  return <SiteDialog className="site-dialog service-sheet" title={text.name} onClose={onClose}>
    <div className="service-sheet-body">
      {service.imageId ? <img className="service-sheet-image" src={`/api/media/${service.imageId}`} alt={text.name} decoding="async" /> : <Media service={service} size={72} />}
      <p>{lead}</p>
      {items.length > 0 && <><h3>{w.includes}</h3><ul>{items.map((item) => <li key={item}>{item}</li>)}</ul></>}
      <p className="service-sheet-price"><Price service={service} /></p>
      <p className="service-warning" role="note"><UiIcon name="alert" size={18} /> {servicePriceWarning[locale]}</p>
      <div className="service-sheet-actions">
        <AddServiceButton service={cartLine(service)} />
        <Link className="text-link" href={serviceDetailsHref(service, ruPaths, locale)}>{w.fullPage} →</Link>
      </div>
    </div>
  </SiteDialog>;
}

/**
 * The services page below its title: search, the first-purchase offer and the specialist call side by side,
 * category chips, the services, problems in plain words, questions and free tools; the cart bar at the bottom.
 */
export function ServiceCatalog({ services }: { services: ServiceCard[] }) {
  const { locale } = useSitePreferences();
  const w = words[locale];
  const [category, setCategory] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState<ServiceCard | null>(null);
  const [solved, setSolved] = useState<{ service: ServiceCard; already: boolean } | null>(null);
  const cart = useServiceCart();
  const inCart = (service: ServiceCard) => cart.some((line) => line.serviceId === service.id);
  const call = services.find((service) => service.slug === SPECIALIST_CALL_SLUG) ?? null;
  const rest = useMemo(() => services.filter((service) => service.slug !== SPECIALIST_CALL_SLUG), [services]);
  const categories = useMemo(() => orderedCategories(serviceCategories(rest)), [rest]);
  const found = useMemo(() => searchServices(rest, query), [rest, query]);
  const shown = category ? found.filter((service) => service.category?.slug === category) : found;
  const bySlug = useMemo(() => new Map(services.map((service) => [service.slug, service])), [services]);

  // The cart keeps the names and prices the page shows now; services switched off leave it.
  useEffect(() => { refreshServiceCart(services.map((service) => ({ id: service.id, name: service.name, priceMinor: service.startingPriceMinor }))); }, [services]);

  function solve(problem: (typeof serviceProblems)[number]) {
    const service = bySlug.get(problem.service);
    if (service) {
      const outcome = solveOutcome(inCart(service), false, false);
      if (outcome.add) addServiceToCart(cartLine(service));
      setSolved({ service, already: outcome.already });
      return;
    }
    // The service is not on the site (switched off): show its chip instead.
    setSolved(null);
    setQuery("");
    setCategory(problem.category && categories.some((item) => item.slug === problem.category) ? problem.category : null);
    document.getElementById("service-list")?.scrollIntoView({ block: "start" });
  }

  const callText = call ? serviceText(call, locale) : null;
  return <section className="service-catalog">
    <div className="svc-intro">
      <h1 className="page-title"><span>{w.intro[0]}</span> <span>{w.intro[1]}</span></h1>
      <label className="svc-search">
        <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round"><circle cx="11" cy="11" r="6.5" /><path d="m16 16 4.5 4.5" /></svg>
        <span className="sr-only">{w.search}</span>
        <input type="search" value={query} placeholder={w.search} enterKeyHint="search" autoComplete="off" onChange={(event) => setQuery(event.target.value)} />
      </label>
    </div>

    <div className="svc-top-row">
      <FirstPurchasePromo />
      {call && callText && <article className="service-call-card">
        <ServiceOpenLink service={call} onOpen={setOpen}>
          <Media service={call} size={56} />
          <span className="svc-row-text"><strong>{callText.name}</strong><Price service={call} /></span>
        </ServiceOpenLink>
        <ServiceStepper service={cartLine(call)} />
      </article>}
    </div>

    <div id="service-list" className="svc-list-head">
      <h2 className="service-catalog-title">{w.list}</h2>
      {categories.length > 1 && <div className="service-chips" role="group" aria-label={w.list}>
        <button type="button" className="service-chip" aria-pressed={category === null} onClick={() => setCategory(null)}>{w.all}</button>
        {categories.map((item) => <button type="button" className="service-chip" key={item.slug} aria-pressed={category === item.slug} onClick={() => setCategory(item.slug)}>
          {serviceCategoryLabels[item.slug]?.[locale] ?? item.name}
        </button>)}
      </div>}
    </div>
    {rest.length === 0 && !call && <p className="muted">{w.empty}</p>}
    {rest.length > 0 && shown.length === 0 && <p className="muted" role="status">{w.noMatch}</p>}
    <div className="svc-list">{shown.map((service) => <ServiceRow key={service.id} service={service} onOpen={setOpen} />)}</div>

    <section className="svc-solve" id="needs" aria-labelledby="svc-solve-title">
      <h2 id="svc-solve-title">{w.solve}</h2>
      <p className="muted">{w.solveHint}</p>
      <ul>{serviceProblems.map((problem) => <li key={problem.id} id={`need-${problem.id}`}>
        <button type="button" onClick={() => solve(problem)}><span>{problem.text[locale]}</span><UiIcon name="plus" size={18} /></button>
      </li>)}</ul>
      {solved && (() => {
        const name = serviceText(solved.service, locale).name;
        const offer = call ? solveOutcome(true, inCart(call), solved.service.id === call.id).offerCall : false;
        return <p className="svc-solved" role="status">
          {solved.already ? w.already(name) : w.added(name)}
          {call && offer && <button type="button" className="text-link" onClick={() => { if (!inCart(call)) addServiceToCart(cartLine(call)); setSolved({ service: call, already: false }); }}>{w.addCall}</button>}
        </p>;
      })()}
    </section>

    <section className="svc-faq" id="faq" aria-labelledby="svc-faq-title">
      <h2 id="svc-faq-title">{w.faq}</h2>
      {serviceFaq[locale].map(([question, answer]) => <details key={question}><summary>{question}</summary><p>{answer}</p></details>)}
    </section>

    <section className="svc-tools" aria-labelledby="svc-tools-title">
      <h2 id="svc-tools-title">{w.tools}</h2>
      <div>{serviceTools.map((tool) => <Link className="svc-tool" key={tool.href} href={tool.href}>
        <span className="svc-media is-icon" aria-hidden="true"><UiIcon name={tool.icon} size={24} /></span>
        <span><strong>{tool.title[locale]}</strong><span>{tool.text[locale]}</span></span>
        <UiIcon name="chevronRight" size={18} />
      </Link>)}</div>
    </section>

    <ServiceCartBar emptyCall={call ? cartLine(call) : null} />
    {open && <ServiceDetails service={open} onClose={() => setOpen(null)} />}
  </section>;
}
