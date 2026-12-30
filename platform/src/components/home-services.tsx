"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useSitePreferences } from "./site-preferences";
import { AddServiceButton, addServiceToCart, serviceCartWords, ServiceStartingPrice, useServiceCart } from "./service-cart";
import { ServiceMiniCards } from "./service-mini-cards";
import { mainServices } from "@/lib/home-facts";
import { homeCopy } from "@/lib/home-copy";
import { serviceDetailsHref, serviceText, SPECIALIST_CALL_SLUG, type ServiceCard } from "@/lib/service-catalog";

const ruPaths = Object.fromEntries(mainServices.uz.map((service, index) => [service.href, mainServices.ru[index]?.href ?? service.href]));
const perMonth = { uz: "/ oy", ru: "/ мес.", en: "/ mo" } as const;
const LIST_SIZE = 8;

/**
 * The home page's main services. Wide screens: the specialist call on the left and a two-column price list
 * (name, price, "+") on the right. Phones: a compact call row above the swipeable row of small cards.
 * "Chaqirish" puts the call in the services cart and opens the cart; "+" only adds to the cart.
 */
export function HomeServices({ services, label }: { services: ServiceCard[]; label: string }) {
  const { locale } = useSitePreferences();
  const router = useRouter();
  const cart = useServiceCart();
  const h = homeCopy[locale];
  const w = serviceCartWords[locale];
  const call = services.find((service) => service.slug === SPECIALIST_CALL_SLUG) ?? null;
  const rest = services.filter((service) => service.slug !== SPECIALIST_CALL_SLUG);
  const line = (service: ServiceCard) => ({ serviceId: service.id, name: service.name, slug: service.slug, priceMinor: service.startingPriceMinor });
  const callNow = () => {
    if (!call) return;
    if (!cart.some((item) => item.serviceId === call.id)) addServiceToCart(line(call));
    router.push("/services/cart");
  };
  const price = (service: ServiceCard) => <><ServiceStartingPrice priceMinor={service.startingPriceMinor} />{service.pricingType === "MONTHLY" && service.startingPriceMinor !== null ? ` ${perMonth[locale]}` : ""}</>;
  return <div className={`home-svc${call ? "" : " no-call"}`}>
    {call && <div className="home-svc-call">
      <div className="home-svc-call-text"><h3>{serviceText(call, locale).name}</h3><p>{h.callText}</p></div>
      <span className="home-svc-call-price">{price(call)}</span>
      <button type="button" className="button" onClick={callNow}>{w.call}</button>
    </div>}
    <ul className="home-svc-list" aria-label={label}>
      {rest.slice(0, LIST_SIZE).map((service) => <li key={service.id}>
        <Link href={serviceDetailsHref(service, ruPaths, locale)}>{serviceText(service, locale).name}</Link>
        <span className="home-svc-price">{price(service)}</span>
        <AddServiceButton compact service={line(service)} />
      </li>)}
    </ul>
    <div className="home-svc-mini"><ServiceMiniCards services={rest} label={label} /></div>
  </div>;
}
