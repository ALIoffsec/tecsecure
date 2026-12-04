"use client";

import { useEffect } from "react";

const CONTROLS = ".button, .shop-add-to-cart, .auth-submit, .shop-chip, .shop-quick-view, .shop-compare-button, .portal-icon-link, .portal-account, .preference-button, .account-button, .service-category-tab, .admin-management-category, .feature-hero-selector button, .work-arrow, .feature-wallet-flip";
const SURFACES = ".panel-card, .card, .shop-card, .hub-path, .feature-tile, .shop-summary, .product-buybox, .admin-sidebar, .customer-sidebar, .metric, .order-card, .need-card, .managed-service-card, .learn-module-card, .learn-path-card, .original-auth";

/** Backdrop refraction only renders in Chromium, and only desktops can afford it. */
function canRefract() {
  const brands = (navigator as Navigator & { userAgentData?: { brands?: { brand: string }[]; mobile?: boolean } }).userAgentData;
  return Boolean(brands?.brands?.some(item => item.brand === "Chromium") && !brands.mobile)
    && window.matchMedia("(hover: hover) and (pointer: fine) and (prefers-reduced-transparency: no-preference)").matches;
}

export function SiteMotion() {

  // No page-arrival fade and no scroll reveal (spec 2026-12-06: only short, functional motion stays).
  // The light follows the pointer across glass (no ripple on press: a press only scales the control).
  useEffect(() => {
    const root = document.documentElement;
    if (canRefract()) root.dataset.refract = "";
    let frame = 0;
    let lastEvent: PointerEvent | null = null;
    let lit: HTMLElement[] = [];
    const paint = () => {
      frame = 0;
      if (!lastEvent || !(lastEvent.target instanceof Element)) return;
      const targets = [lastEvent.target.closest<HTMLElement>(CONTROLS), lastEvent.target.closest<HTMLElement>(SURFACES)].filter((item): item is HTMLElement => Boolean(item));
      lit.filter(item => !targets.includes(item)).forEach(item => { item.style.removeProperty("--lx"); item.style.removeProperty("--ly"); });
      lit = targets;
      for (const item of targets) {
        const box = item.getBoundingClientRect();
        item.style.setProperty("--lx", `${lastEvent.clientX - box.left}px`);
        item.style.setProperty("--ly", `${lastEvent.clientY - box.top}px`);
      }
    };
    const onMove = (event: PointerEvent) => {
      if (event.pointerType !== "mouse") return;
      lastEvent = event;
      if (!frame) frame = requestAnimationFrame(paint);
    };
    document.addEventListener("pointermove", onMove, { passive: true });
    return () => {
      cancelAnimationFrame(frame);
      document.removeEventListener("pointermove", onMove);
      delete root.dataset.refract;
    };
  }, []);

  return <svg className="liquid-defs" width="0" height="0" aria-hidden="true" focusable="false"><defs>
    <filter id="liquid-refract" x="-10%" y="-10%" width="120%" height="120%" colorInterpolationFilters="sRGB">
      <feTurbulence type="fractalNoise" baseFrequency=".008 .013" numOctaves="2" seed="11" result="noise" />
      <feGaussianBlur in="noise" stdDeviation="2" result="soft" />
      <feDisplacementMap in="SourceGraphic" in2="soft" scale="34" xChannelSelector="R" yChannelSelector="G" />
    </filter>
  </defs></svg>;
}
