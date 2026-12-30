"use client";

import Image from "next/image";
import Link from "next/link";
import { UiIcon } from "@/components/ui-icon";
import { useSitePreferences } from "@/components/site-preferences";
import type { HeroProduct, HeroTexts } from "@/components/home-hero";
import { journeyCopy } from "@/lib/journey-copy";
import { homeCopy } from "@/lib/home-copy";
import { ThemeDrawing } from "./drawings";

const isCamera = (product: HeroProduct) => /kamera|camera|камера/i.test(product.name);

/** The first screen used with a site theme: what the company does, two actions, and three pictured doors into the site. */
export default function ThemeHero({ texts, products }: { texts: HeroTexts; products: HeroProduct[] }) {
  const { locale } = useSitePreferences();
  const c = journeyCopy[locale];
  const h = homeCopy[locale];
  // The shop shows a product, services show a camera like the ones we install; both are photos from the shop.
  const camera = products.find(isCamera);
  const product = products.find(item => !isCamera(item)) ?? products.find(item => item !== camera);
  const photo = (item: HeroProduct, sizes: string) => <Image src={`/api/media/${item.imageId}`} alt="" width={320} height={320} sizes={sizes} priority />;
  return <section className="theme-hero" aria-labelledby="home-hero-title">
    <div className="container theme-hero-grid">
      <div className="theme-hero-copy">
        <h1 id="home-hero-title">{texts.title}{texts.highlight && <> <span>{texts.highlight}</span></>}</h1>
        <p>{texts.lead}</p>
        <div className="theme-hero-actions">
          <Link className="button" href={`/contact?mode=callback&topic=${encodeURIComponent(h.inspectTopic)}`}>{texts.primary}</Link>
          <Link className="button secondary" href="/estimate?tab=cctv">{texts.secondary}</Link>
        </div>
      </div>
      <nav className="theme-doors" aria-label={c.eyebrow}>
        <Link className="theme-door is-shop" href="/products">
          <span className="theme-door-art" aria-hidden="true">{product ? photo(product, "(max-width: 640px) 30vw, 300px") : <UiIcon name="box" size={64} />}</span>
          <strong>{c.shop}</strong><small>{c.shopLine}</small>
        </Link>
        <Link className="theme-door" href="/services">
          <span className="theme-door-art" aria-hidden="true">{camera ? photo(camera, "(max-width: 640px) 30vw, 200px") : <UiIcon name="camera" size={64} />}</span>
          <strong>{c.services}</strong><small>{c.serviceLine}</small>
        </Link>
        <Link className="theme-door" href="/learning">
          <span className="theme-door-art is-drawing" aria-hidden="true"><ThemeDrawing kind="laptop" /></span>
          <strong>{c.learning}</strong><small>{c.learningLine}</small>
        </Link>
      </nav>
    </div>
  </section>;
}
