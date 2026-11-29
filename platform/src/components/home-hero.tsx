"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useId, useMemo, useRef, useState } from "react";
import { useSitePreferences } from "./site-preferences";
import { UiIcon, type IconName } from "./ui-icon";
import { useLearningCatalog } from "./learning-catalog-context";
import { LearningCardArt } from "./learning-card-art";
import { useLearningText } from "./learning-shared";
import { journeyCopy } from "@/lib/journey-copy";
import { homeCopy } from "@/lib/home-copy";
import { mainServices } from "@/lib/home-facts";
import { motionOff } from "@/lib/motion";
import { NAVIGATE_EVENT } from "./nav-progress";

/** A shop product the hero may show: its name and one photo. */
export type HeroProduct = { id: string; name: string; imageId: string };

type Kind = "services" | "learning" | "shop";
type Card =
  | { key: string; kind: "services"; title: string; line: string; icon: IconName }
  | { key: string; kind: "learning"; title: string; line: string; slug: string; category: Parameters<typeof LearningCardArt>[0]["category"] }
  | { key: string; kind: "shop"; title: string; imageId: string };

const serviceIcons: IconName[] = ["camera", "network", "shield", "toolbox"];
const IDLE_STEP_MS = 2800;
const SPIN_STEP_MS = 170;
const SPIN_TOTAL_MS = 880;

/**
 * The home hero. On the right a stack of glass cards shows real content: the main services, courses
 * from the catalogue and shop products on white tiles. The three buttons are real links; a click
 * runs that section's own cards through the stack (under 900 ms, the page prefetching meanwhile)
 * and then opens the section. With motion off, a modifier key or no script, the link opens at once.
 */
export type HeroTexts = { title: string; highlight: string; lead: string; primary: string; secondary: string };

export function HomeHero({ products, texts }: { products: HeroProduct[]; texts?: HeroTexts }) {
  const { locale } = useSitePreferences();
  const { pick, tx } = useLearningText();
  const c = journeyCopy[locale];
  const h = homeCopy[locale];
  const catalog = useLearningCatalog();
  const router = useRouter();
  const detailId = useId();
  const [kind, setKind] = useState<Kind | null>(null);
  const [step, setStep] = useState(0);
  const [spinning, setSpinning] = useState<Kind | null>(null);
  const timers = useRef<number[]>([]);

  const entries: { kind: Kind; href: string; title: string; line: string; icon: IconName }[] = [
    { kind: "services", href: "/services", title: c.services, line: c.serviceLine, icon: "toolbox" },
    { kind: "learning", href: "/learning", title: c.learning, line: c.learningLine, icon: "book" },
    { kind: "shop", href: "/products", title: c.shop, line: c.shopLine, icon: "box" },
  ];

  const decks = useMemo(() => {
    const services: Card[] = mainServices[locale].map((service, index) => ({ key: `s-${service.id}`, kind: "services", title: service.title, line: service.hook, icon: serviceIcons[index] ?? "toolbox" }));
    const courses: Card[] = [...catalog.modules]
      .sort((a, b) => Number(b.modulePriceTec === 0) - Number(a.modulePriceTec === 0))
      .slice(0, 5)
      .map(module => ({ key: `c-${module.slug}`, kind: "learning", title: pick(module.title), line: `${module.sections.length} ${tx.sectionsCount} · ${module.hours} ${tx.hours}`, slug: module.slug, category: module.category }));
    const shop: Card[] = products.slice(0, 5).map(product => ({ key: `p-${product.id}`, kind: "shop", title: product.name, imageId: product.imageId }));
    // At rest the stack mixes all three, one of each in turn.
    const mixed: Card[] = [];
    for (let index = 0; index < 5; index += 1) for (const deck of [services, courses, shop]) if (deck[index]) mixed.push(deck[index]);
    return { services, learning: courses, shop, mixed };
  }, [locale, catalog.modules, products, pick, tx]);

  const deck = (kind && decks[kind].length ? decks[kind] : decks.mixed);

  // The resting stack turns slowly; never with motion off, while a section spins, or in a hidden tab.
  useEffect(() => {
    if (spinning || deck.length < 2) return;
    const id = window.setInterval(() => {
      if (!motionOff() && document.visibilityState === "visible") setStep(value => value + 1);
    }, IDLE_STEP_MS);
    return () => window.clearInterval(id);
  }, [spinning, deck.length]);

  useEffect(() => () => timers.current.forEach(id => window.clearTimeout(id)), []);

  const preview = (next: Kind) => {
    if (spinning || next === kind) return;
    setKind(next);
    setStep(0);
  };

  const open = (event: React.MouseEvent<HTMLAnchorElement>, entry: (typeof entries)[number]) => {
    if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    router.prefetch(entry.href);
    if (motionOff() || spinning || decks[entry.kind].length < 2) return;
    event.preventDefault();
    window.dispatchEvent(new Event(NAVIGATE_EVENT));
    setKind(entry.kind);
    setSpinning(entry.kind);
    setStep(0);
    const steps = Math.min(decks[entry.kind].length, Math.floor(SPIN_TOTAL_MS / SPIN_STEP_MS));
    for (let index = 1; index <= steps; index += 1) timers.current.push(window.setTimeout(() => setStep(index), index * SPIN_STEP_MS));
    timers.current.push(window.setTimeout(() => router.push(entry.href), SPIN_TOTAL_MS));
  };

  const current = entries.find(entry => entry.kind === kind) ?? entries[0];
  const size = deck.length;
  const front = size ? ((step % size) + size) % size : 0;

  return <section className="brand-hero" aria-labelledby="home-hero-title">
    <div className="container brand-hero-layout">
      <div className="brand-hero-copy">
        <h1 id="home-hero-title">{texts?.title ?? h.title}{(texts?.highlight ?? h.highlight) && <span>{texts?.highlight ?? h.highlight}</span>}</h1>
        <p className="lead">{texts?.lead ?? h.lead}</p>
        <div className="journey-actions">
          <Link className="button" href={`/contact?mode=callback&topic=${encodeURIComponent(h.inspectTopic)}`}>{texts?.primary ?? h.inspect}</Link>
          <Link className="button secondary" href="/estimate?tab=cctv">{texts?.secondary ?? h.calculate}</Link>
        </div>
      </div>
      <div className="feature-hero-showcase hero-real" data-spinning={spinning ? "true" : undefined}>
        <div className="hero-real-stage" aria-hidden="true">
          {deck.map((card, index) => {
            const position = (index - front + size) % size;
            const place = position === 0 ? "front" : position === 1 ? "next" : position === 2 ? "after" : position === size - 1 ? "gone" : "hidden";
            return <div className={`hero-real-card is-${card.kind}`} data-place={place} key={card.key}>
              {card.kind === "services" && <>
                <span className="hero-real-icon"><UiIcon name={card.icon} size={30} /></span>
                <strong>{card.title}</strong><small>{card.line}</small>
              </>}
              {card.kind === "learning" && <>
                <LearningCardArt category={card.category} slug={card.slug} title={card.title} />
                <strong>{card.title}</strong><small>{card.line}</small>
              </>}
              {card.kind === "shop" && <>
                <span className="hero-real-photo"><Image src={`/api/media/${card.imageId}`} alt="" width={240} height={180} sizes="240px" loading={position === 0 ? "eager" : "lazy"} /></span>
                <strong>{card.title}</strong>
              </>}
            </div>;
          })}
        </div>
        <nav className="feature-hero-selector" aria-label={c.eyebrow}>
          {entries.map(entry => <Link key={entry.kind} href={entry.href} aria-current={kind === entry.kind ? "true" : undefined} aria-describedby={detailId}
            onPointerEnter={() => { preview(entry.kind); router.prefetch(entry.href); }} onFocus={() => preview(entry.kind)} onClick={event => open(event, entry)}>
            <UiIcon name={entry.icon} size={16} />{entry.title}
          </Link>)}
        </nav>
        <p className="feature-hero-detail" key={current.href} id={detailId}><Link href={current.href}>{current.line} <span aria-hidden="true">→</span></Link></p>
      </div>
    </div>
  </section>;
}
