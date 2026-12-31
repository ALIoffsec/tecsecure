"use client";

import Image from "next/image";
import Link from "next/link";
import { UiIcon } from "@/components/ui-icon";
import { useSitePreferences } from "@/components/site-preferences";
import type { HeroProduct, HeroTexts } from "@/components/home-hero";
import { journeyCopy } from "@/lib/journey-copy";
import { homeCopy } from "@/lib/home-copy";
import { staticPictures } from "@/lib/theme-picture-files";
import { ThemeDrawing } from "./drawings";

const isCamera = (product: HeroProduct) => /kamera|camera|камера/i.test(product.name);

/** The first screen used with a site theme: what the company does, two actions, and three pictured doors into the site. */
export default function ThemeHero({ texts, products, picture }: { texts: HeroTexts; products: HeroProduct[]; /** A shop photo no other block of the page shows. */ picture?: string }) {
  const { locale } = useSitePreferences();
  const c = journeyCopy[locale];
  const h = homeCopy[locale];
  // The shop door shows a product, the services door an installer's tools.
  const shop = picture ?? (products.find(item => !isCamera(item)) ?? products[0])?.imageId;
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
          <span className="theme-door-art" aria-hidden="true">{shop ? <Image src={`/api/media/${shop}`} alt="" width={320} height={320} sizes="(max-width: 640px) 30vw, 300px" priority /> : <UiIcon name="box" size={64} />}</span>
          <strong>{c.shop}</strong><small>{c.shopLine}</small>
        </Link>
        <Link className="theme-door" href="/services">
          <span className="theme-door-art" aria-hidden="true"><Image {...staticPictures.kit} alt="" sizes="(max-width: 640px) 30vw, 260px" priority /></span>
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
