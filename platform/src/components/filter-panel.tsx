"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { useSitePreferences } from "./site-preferences";
import { shopCopy } from "@/lib/shop-copy";

/**
 * Wide screens: a plain filter column beside the results. Phones and tablets: the categories run in one
 * row above the results and the other filters open as a bottom sheet from the "Filtr" button.
 */
export function FilterPanel({ children, activeCount, categories, categoryRow, results }: { children: ReactNode; activeCount: number; categories: ReactNode; categoryRow: ReactNode; results: ReactNode }) {
  const [open, setOpen] = useState(false);
  const toggle = useRef<HTMLButtonElement>(null);
  const { locale } = useSitePreferences();
  const c = shopCopy[locale];
  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      setOpen(false);
      toggle.current?.focus();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open]);
  const close = () => { setOpen(false); toggle.current?.focus(); };
  return <>
    <div className="shop-category-row">
      {categoryRow}
      <button ref={toggle} type="button" className="button secondary shop-filters-toggle" aria-expanded={open} aria-controls="shop-filters" onClick={() => setOpen((v) => !v)}>
        {c.filterButton}{activeCount > 0 ? ` (${activeCount})` : ""}
      </button>
    </div>
    <div className="shop-layout">
      <aside className="shop-filters" id="shop-filters" data-open={open} aria-label={c.filter}>
        <div className="shop-filters-head">
          <h2>{c.filter}</h2>
          <button type="button" className="shop-filters-close" aria-label={c.close} onClick={close}><span aria-hidden="true">×</span></button>
        </div>
        {categories}
        {children}
      </aside>
      {open && <div className="shop-filters-backdrop" aria-hidden="true" onClick={close} />}
      {results}
    </div>
  </>;
}
