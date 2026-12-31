"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import type { ReactNode } from "react";
import { useSitePreferences } from "@/components/site-preferences";
import { AddServiceButton, addServiceToCart, serviceCartWords, ServiceStartingPrice, useServiceCart } from "@/components/service-cart";
import { mainServices } from "@/lib/home-facts";
import { homeCopy } from "@/lib/home-copy";
import { categoryName } from "@/lib/product-i18n";
import { serviceDetailsHref, serviceText, SPECIALIST_CALL_SLUG, type ServiceCard } from "@/lib/service-catalog";
import { servicePicture, type ThemePictures } from "@/lib/theme-pictures";
import { staticPictures } from "@/lib/theme-picture-files";
import { ThemeDrawing } from "./drawings";

const ruPaths = Object.fromEntries(mainServices.uz.map((service, index) => [service.href, mainServices.ru[index]?.href ?? service.href]));
const perMonth = { uz: "/ oy", ru: "/ мес.", en: "/ mo" } as const;
/** Two rows of four on a phone, one row on a computer. */
const TILES = 8;

export function Photo({ id, sizes = "(max-width: 760px) 22vw, 140px" }: { id: string; sizes?: string }) {
  return <Image src={`/api/media/${id}`} alt="" width={256} height={256} sizes={sizes} />;
}

/** Long Uzbek words may break only at a seam, and only when they do not fit. */
const seams = (name: string) => name.replace(/(kiber|video)(?=[a-z]{5})/gi, "$1\u00AD").replace(/(registrator|konferensiya|xavfsizlik)(?=lar|si)/gi, "$1\u00AD").replace(/(signali)(?=zatsiya)/gi, "$1\u00AD");

function Tile({ href, picture, name, note, action }: { href: string; picture: ReactNode; name: string; note?: ReactNode; action?: ReactNode }) {
  return <li className="theme-tile">
    <Link href={href}><span className="theme-tile-art" aria-hidden="true">{picture}</span><strong>{seams(name)}</strong>{note && <small>{note}</small>}</Link>
    {action}
  </li>;
}

/** The services block of a themed home page: pictured tiles, then a banner that sends a specialist. */
export function ThemeServices({ services, label, pictures }: { services: ServiceCard[]; label: string; pictures: ThemePictures }) {
  const { locale } = useSitePreferences();
  const router = useRouter();
  const cart = useServiceCart();
  const h = homeCopy[locale];
  const w = serviceCartWords[locale];
  const call = services.find(service => service.slug === SPECIALIST_CALL_SLUG) ?? null;
  const rest = services.filter(service => service.slug !== SPECIALIST_CALL_SLUG).slice(0, TILES);
  const line = (service: ServiceCard) => ({ serviceId: service.id, name: service.name, slug: service.slug, priceMinor: service.startingPriceMinor });
  const price = (service: ServiceCard) => <><ServiceStartingPrice priceMinor={service.startingPriceMinor} />{service.pricingType === "MONTHLY" && service.startingPriceMinor !== null ? ` ${perMonth[locale]}` : ""}</>;
  const callNow = () => {
    if (!call) return;
    if (!cart.some(item => item.serviceId === call.id)) addServiceToCart(line(call));
    router.push("/services/cart");
  };
  return <>
    <ul className="theme-tiles" aria-label={label}>
      {rest.map(service => {
        const picture = servicePicture(service, pictures);
        return <Tile key={service.id} href={serviceDetailsHref(service, ruPaths, locale)} name={serviceText(service, locale).name} note={price(service)}
          picture={"imageId" in picture ? <Photo id={picture.imageId} /> : "file" in picture ? <Image {...staticPictures[picture.file]} alt="" sizes="(max-width: 760px) 22vw, 140px" /> : <ThemeDrawing kind={picture.drawing} />} action={<AddServiceButton compact service={line(service)} />} />;
      })}
    </ul>
    {call && <div className="theme-call">
      <div className="theme-call-text">
        <h3>{serviceText(call, locale).name}</h3><p>{h.callText}</p>
        <div><span className="theme-call-price">{price(call)}</span><button type="button" onClick={callNow}>{w.call}<span aria-hidden="true">→</span></button></div>
      </div>
      <span className={`theme-call-art${call.imageId ? " is-photo" : ""}`} aria-hidden="true">{call.imageId ? <Photo id={call.imageId} sizes="280px" /> : <Image {...staticPictures.bag} alt="" sizes="(max-width: 640px) 45vw, 260px" />}</span>
    </div>}
  </>;
}

/** Shop categories as pictured tiles, above the product row. */
export function ThemeCategories({ categories, label }: { categories: ThemePictures["categories"]; label: string }) {
  const { locale } = useSitePreferences();
  if (!categories.length) return null;
  return <ul className="theme-tiles is-shop" aria-label={label}>
    {categories.slice(0, TILES).map(item => <Tile key={item.slug} href={`/products?category=${item.slug}`} name={categoryName(item.name, locale)} picture={<Photo id={item.imageId} />} />)}
  </ul>;
}
