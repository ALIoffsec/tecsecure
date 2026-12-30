"use client";

import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { shopCopy } from "@/lib/shop-copy";
import type { CatalogMedia } from "@/lib/catalog-utils";
import { ProductCard, type ProductCardRecord } from "./product-card";
import { useSitePreferences } from "./site-preferences";

type Card = ProductCardRecord & { assets: CatalogMedia[] };

/**
 * Keeps adding products under the ones already on screen: when the end of the list comes near, the next
 * batch loads by itself (no button). The address follows along, so a reload or a shared link opens the
 * same place. A button appears only when a batch failed, to try again.
 */
export function ShopGrid({ children, ids, page, pages, total, pageSize, query }: {
  children: ReactNode; ids: string[]; page: number; pages: number; total: number; pageSize: number; query: string;
}) {
  const { locale } = useSitePreferences();
  const c = shopCopy[locale];
  const [cards, setCards] = useState<Card[]>([]);
  const [position, setPosition] = useState({ page, pages, total });
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const grid = useRef<HTMLDivElement>(null);
  const request = useRef<AbortController | null>(null);
  const sentinel = useRef<HTMLDivElement>(null);

  useEffect(() => () => request.current?.abort(), []);

  const address = (target: number) => `/products?${[query, `page=${target}`].filter(Boolean).join("&")}`;

  const showMore = useCallback(async () => {
    if (busy || failed) return;
    const controller = new AbortController();
    request.current = controller;
    setBusy(true);
    setFailed(false);
    const target = position.page + 1;
    try {
      const response = await fetch(`/api/products/list?${[query, `page=${target}`].filter(Boolean).join("&")}`, { signal: controller.signal });
      if (!response.ok) throw new Error(String(response.status));
      const data = await response.json() as { products: Card[]; total: number; pages: number };
      // A product published in the meantime shifts the order; nothing should appear twice.
      setCards(previous => {
        const seen = new Set([...ids, ...previous.map(card => card.id)]);
        return [...previous, ...data.products.filter(card => !seen.has(card.id))];
      });
      setPosition({ page: target, pages: data.pages, total: data.total });
      window.history.replaceState(null, "", address(target));
    } catch (error) {
      if (!controller.signal.aborted) { setFailed(true); console.error(error); }
    } finally {
      if (!controller.signal.aborted) setBusy(false);
    }
  }, [busy, failed, position, ids, query]);

  const more = position.page < position.pages;
  // Loads the next batch while the last cards are still about a screen away, so scrolling rarely waits.
  useEffect(() => {
    const target = sentinel.current;
    if (!target || !more || busy || failed) return;
    const observer = new IntersectionObserver(entries => { if (entries.some(entry => entry.isIntersecting)) void showMore(); }, { rootMargin: "0px 0px 900px 0px" });
    observer.observe(target);
    return () => observer.disconnect();
  }, [more, busy, failed, showMore]);
  return <>
    <div className="shop-grid" ref={grid}>
      {children}
      {cards.map(({ assets, ...product }) => <ProductCard key={product.id} product={product} assets={assets} />)}
    </div>
    {position.pages > 1 && <div className="shop-more">
      <p className="shop-more-count" role="status">{Math.min(position.page * pageSize, position.total)} / {position.total}</p>
      {failed && <p className="shop-more-error" role="alert">{c.loadMoreFailed}</p>}
      {busy && <p className="shop-more-loading" role="status">{c.loadingMore}</p>}
      {failed && more && <button className="button secondary" type="button" onClick={() => { setFailed(false); }}>{c.showMore}</button>}
    </div>}
    {more && <div ref={sentinel} className="shop-more-sentinel" aria-hidden="true" />}
  </>;
}
