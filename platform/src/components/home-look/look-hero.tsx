"use client";

import "@/app/home-look.css";
import Image from "next/image";
import Link from "next/link";
import { UiIcon } from "@/components/ui-icon";
import { useSitePreferences } from "@/components/site-preferences";
import type { HeroProduct, HeroTexts } from "@/components/home-hero";
import { journeyCopy } from "@/lib/journey-copy";
import { homeCopy } from "@/lib/home-copy";

/** The new looks' first screen: what the company does, two actions, and three large doors into the site. */
export default function LookHero({ texts, product }: { texts: HeroTexts; product?: HeroProduct }) {
  const { locale } = useSitePreferences();
  const c = journeyCopy[locale];
  const h = homeCopy[locale];
  return <section className="look-hero" aria-labelledby="home-hero-title">
    <div className="container look-hero-grid">
      <div className="look-hero-copy">
        <h1 id="home-hero-title">{texts.title}{texts.highlight && <> <span>{texts.highlight}</span></>}</h1>
        <p>{texts.lead}</p>
        <div className="look-hero-actions">
          <Link className="button" href={`/contact?mode=callback&topic=${encodeURIComponent(h.inspectTopic)}`}>{texts.primary}</Link>
          <Link className="button secondary" href="/estimate?tab=cctv">{texts.secondary}</Link>
        </div>
      </div>
      <nav className="look-doors" aria-label={c.eyebrow}>
        <Link className="look-door is-shop" href="/products">
          <span className="look-door-art" aria-hidden="true">{product ? <Image src={`/api/media/${product.imageId}`} alt="" width={320} height={320} sizes="(max-width: 640px) 30vw, 300px" priority /> : <UiIcon name="box" size={64} />}</span>
          <strong>{c.shop}</strong><small>{c.shopLine}</small>
        </Link>
        <Link className="look-door" href="/services">
          <span className="look-door-icon" aria-hidden="true"><UiIcon name="camera" size={30} /></span>
          <strong>{c.services}</strong><small>{c.serviceLine}</small>
        </Link>
        <Link className="look-door" href="/learning">
          <span className="look-door-icon" aria-hidden="true"><UiIcon name="book" size={30} /></span>
          <strong>{c.learning}</strong><small>{c.learningLine}</small>
        </Link>
      </nav>
    </div>
  </section>;
}
