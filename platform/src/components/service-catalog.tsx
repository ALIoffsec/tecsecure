"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { useSitePreferences } from "./site-preferences";
import { UiIcon, type IconName } from "./ui-icon";
import { AddServiceButton, refreshServiceCart, ServiceStartingPrice } from "./service-cart";
import { FirstPurchasePromo } from "./first-purchase-promo";
import { mainServices } from "@/lib/home-facts";
import { servicePriceWarning } from "@/lib/service-order-rules";
import { serviceCategories, serviceCategoryLabels, serviceDetailsHref, serviceText, shortDescription, SPECIALIST_CALL_SLUG, type ServiceCard } from "@/lib/service-catalog";

const icons = new Set<IconName>(["camera", "network", "shield", "toolbox", "monitor", "server", "settings", "phone", "cloud", "clock"]);
const iconOf = (icon: string | null): IconName => (icon && icons.has(icon as IconName) ? icon as IconName : "toolbox");

/** The SEO landing pages in Russian, keyed by their Uzbek path, so "Details" opens the right language. */
const ruPaths = Object.fromEntries(mainServices.uz.map((service, index) => [service.href, mainServices.ru[index]?.href ?? service.href]));

const words = {
  uz: { title: "Xizmatni tanlang", all: "Hammasi", details: "Batafsil", perMonth: "/ oy", callHint: "Mutaxassis obyektga keladi, ko‘radi va ish hajmini aytadi.", empty: "Hozircha xizmatlar qo‘shilmagan." },
  ru: { title: "Выберите услугу", all: "Все", details: "Подробнее", perMonth: "/ мес.", callHint: "Специалист приедет на объект, осмотрит и назовёт объём работ.", empty: "Услуги пока не добавлены." },
  en: { title: "Choose a service", all: "All", details: "Details", perMonth: "/ month", callHint: "A specialist comes to the site, looks at it and tells you the scope of work.", empty: "No services have been added yet." }
} as const;

function Media({ service, name }: { service: ServiceCard; name: string }) {
  return service.imageId
    ? <img className="service-tile-image" src={`/api/media/${service.imageId}`} alt={name} loading="lazy" decoding="async" />
    : <span className="service-tile-icon" aria-hidden="true"><UiIcon name={iconOf(service.icon)} size={26} /></span>;
}

function Price({ service }: { service: ServiceCard }) {
  const { locale } = useSitePreferences();
  return <span className="service-tile-price">
    <ServiceStartingPrice priceMinor={service.startingPriceMinor} />
    {service.pricingType === "MONTHLY" && service.startingPriceMinor !== null && <small> {words[locale].perMonth}</small>}
  </span>;
}

/** The services page catalogue: the specialist call and the warning first, then every service by category. */
export function ServiceCatalog({ services }: { services: ServiceCard[] }) {
  const { locale } = useSitePreferences();
  const w = words[locale];
  const [category, setCategory] = useState<string | null>(null);
  const call = services.find((service) => service.slug === SPECIALIST_CALL_SLUG) ?? null;
  const rest = useMemo(() => services.filter((service) => service.slug !== SPECIALIST_CALL_SLUG), [services]);
  const categories = useMemo(() => serviceCategories(rest), [rest]);
  const shown = category ? rest.filter((service) => service.category?.slug === category) : rest;

  // The cart keeps the names and prices the page shows now; services switched off leave it.
  useEffect(() => { refreshServiceCart(services.map((service) => ({ id: service.id, name: service.name, priceMinor: service.startingPriceMinor }))); }, [services]);

  const cartLine = (service: ServiceCard) => ({ serviceId: service.id, name: service.name, slug: service.slug, priceMinor: service.startingPriceMinor });

  return <section className="service-catalog" aria-labelledby="service-catalog-title">
    <FirstPurchasePromo />
    {call && (() => {
      const text = serviceText(call, locale);
      return <article className="service-call-card">
        <Media service={call} name={text.name} />
        <div className="service-call-text">
          <h2>{text.name}</h2>
          <p>{shortDescription(text.description) || w.callHint}</p>
          <Price service={call} />
        </div>
        <AddServiceButton service={cartLine(call)} />
      </article>;
    })()}
    <p className="service-warning" role="note"><UiIcon name="alert" size={18} /> {servicePriceWarning[locale]}</p>

    <h2 id="service-catalog-title" className="service-catalog-title">{w.title}</h2>
    {categories.length > 1 && <div className="service-chips" role="group" aria-label={w.title}>
      <button type="button" className="service-chip" aria-pressed={category === null} onClick={() => setCategory(null)}>{w.all}</button>
      {categories.map((item) => <button type="button" className="service-chip" key={item.slug} aria-pressed={category === item.slug} onClick={() => setCategory(item.slug)}>
        {serviceCategoryLabels[item.slug]?.[locale] ?? item.name}
      </button>)}
    </div>}
    {shown.length === 0 && !call && <p className="muted">{w.empty}</p>}
    <div className="service-tiles">
      {shown.map((service) => {
        const text = serviceText(service, locale);
        return <article className="service-tile" key={service.id}>
          <Media service={service} name={text.name} />
          <h3>{text.name}</h3>
          <p>{shortDescription(text.description)}</p>
          <Price service={service} />
          <div className="service-tile-actions">
            <AddServiceButton service={cartLine(service)} />
            <Link className="text-link" href={serviceDetailsHref(service, ruPaths, locale)}>{w.details} →</Link>
          </div>
        </article>;
      })}
    </div>
  </section>;
}
