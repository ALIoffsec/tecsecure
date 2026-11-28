"use client";

import Link from "next/link";
import { useState } from "react";
import { useSitePreferences } from "./site-preferences";
import { UiIcon, type IconName } from "./ui-icon";
import { journeyCopy } from "@/lib/journey-copy";
import { homeCopy } from "@/lib/home-copy";
import { mediaSrcSet, mediaUrl } from "@/lib/media-url";

export type HeroPhoto = { id: string; title: string };

/**
 * The home hero: one clear sentence and two actions on the left; on the right a real photo
 * (completed work first, shop products otherwise) above the three ways in, as an iOS grouped list.
 * With no photo at all the hero stays typographic.
 */
export function HomeHero({ work, products }: { work: HeroPhoto | null; products: HeroPhoto[] }) {
  const { locale } = useSitePreferences();
  const c = journeyCopy[locale];
  const h = homeCopy[locale];
  const [workFailed, setWorkFailed] = useState(false);
  const entries: { href: string; title: string; line: string; icon: IconName }[] = [
    { href: "/services", title: c.services, line: c.serviceLine, icon: "toolbox" },
    { href: "/learning", title: c.learning, line: c.learningLine, icon: "book" },
    { href: "/products", title: c.shop, line: c.shopLine, icon: "box" },
  ];
  const showWork = work && !workFailed;
  return <section className="brand-hero home-hero" aria-labelledby="home-hero-title">
    <div className="container brand-hero-layout">
      <div className="brand-hero-copy">
        <h1 id="home-hero-title">{h.title}{h.highlight && <span>{h.highlight}</span>}</h1>
        <p className="lead">{h.lead}</p>
        <div className="journey-actions">
          <Link className="button" href={`/contact?mode=callback&topic=${encodeURIComponent(h.inspectTopic)}`}>{h.inspect}</Link>
          <Link className="button secondary" href="/estimate?tab=cctv">{h.calculate}</Link>
        </div>
      </div>
      <div className="home-hero-side">
        {showWork
          ? <figure className="home-hero-photo">
            <img src={mediaUrl(work.id, 960)} srcSet={mediaSrcSet(work.id, [480, 640, 960, 1280])} sizes="(max-width: 900px) 100vw, 480px" alt={work.title} fetchPriority="high" decoding="async" onError={() => setWorkFailed(true)} />
            <figcaption>{work.title}</figcaption>
          </figure>
          : products.length > 0 && <ul className="home-hero-products" aria-label={c.shop}>
            {products.map(item => <li key={item.id}><img src={mediaUrl(item.id, 320)} alt={item.title} loading="eager" decoding="async" /></li>)}
          </ul>}
        <ul className="ios-list" aria-label={c.eyebrow}>
          {entries.map(entry => <li key={entry.href}><Link className="ios-row" href={entry.href}>
            <span className="ios-row-icon"><UiIcon name={entry.icon} size={18} /></span>
            <span className="ios-row-text"><strong>{entry.title}</strong><small>{entry.line}</small></span>
          </Link></li>)}
        </ul>
      </div>
    </div>
  </section>;
}
