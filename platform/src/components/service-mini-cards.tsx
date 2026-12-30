"use client";

import Link from "next/link";
import { useSitePreferences } from "./site-preferences";
import { UiIcon, type IconName } from "./ui-icon";
import { AddServiceButton, ServiceStartingPrice } from "./service-cart";
import { mainServices } from "@/lib/home-facts";
import { serviceDetailsHref, serviceText, type ServiceCard } from "@/lib/service-catalog";

const icons = new Set<IconName>(["camera", "network", "shield", "toolbox", "monitor", "server", "settings", "phone", "cloud", "clock"]);
const ruPaths = Object.fromEntries(mainServices.uz.map((service, index) => [service.href, mainServices.ru[index]?.href ?? service.href]));
const perMonth = { uz: "/ oy", ru: "/ мес.", en: "/ mo" } as const;

/**
 * The home page's small service cards: icon, name (two lines), the "from" price and "+" into the services cart.
 * One swipeable row on phones (three and a half cards in view), six to eight in a row on a computer.
 */
export function ServiceMiniCards({ services, label }: { services: ServiceCard[]; label: string }) {
  const { locale } = useSitePreferences();
  return <div className="service-mini-row" role="list" aria-label={label}>
    {services.map((service) => {
      const { name } = serviceText(service, locale);
      const icon = service.icon && icons.has(service.icon as IconName) ? service.icon as IconName : "toolbox";
      return <article className="service-mini" role="listitem" key={service.id}>
        <Link className="service-mini-link" href={serviceDetailsHref(service, ruPaths, locale)}>
          {service.imageId
            ? <img className="service-mini-image" src={`/api/media/${service.imageId}`} alt="" loading="lazy" decoding="async" />
            : <span className="service-mini-icon" aria-hidden="true"><UiIcon name={icon} size={22} /></span>}
          <span className="service-mini-name">{name}</span>
        </Link>
        <div className="service-mini-foot">
          <span className="service-mini-price"><ServiceStartingPrice narrow priceMinor={service.startingPriceMinor} />{service.pricingType === "MONTHLY" && service.startingPriceMinor !== null ? ` ${perMonth[locale]}` : ""}</span>
          <AddServiceButton compact service={{ serviceId: service.id, name: service.name, slug: service.slug, priceMinor: service.startingPriceMinor }} />
        </div>
      </article>;
    })}
  </div>;
}
