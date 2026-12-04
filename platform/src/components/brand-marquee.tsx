"use client";

import { useSitePreferences } from "./site-preferences";
import { brandLogoSrc, partnerBrandsCopy, type PartnerBrands } from "@/lib/partner-brands";

/**
 * Rows of brand logos that stand still and scroll sideways by hand (spec 2026-12-06: no endless marquee).
 * Each brand shows once.
 */
export function BrandMarquee({ brands }: { brands: PartnerBrands }) {
  const { locale } = useSitePreferences();
  const title = brands.title[locale] || partnerBrandsCopy[locale].title;
  const note = brands.note[locale] || partnerBrandsCopy[locale].note;
  const rows = brands.rows.filter(row => row.length > 0);
  if (rows.length === 0) return null;
  return <section className="brand-strip" aria-label={title}>
    <div className="container brand-strip-heading">
      <h2 className="eyebrow">{title}</h2>
      <span className="small muted">{note}</span>
    </div>
    {rows.map((row, rowIndex) => {
      return <div className="brand-marquee" key={rowIndex}>
        <div className="brand-track" role="list">
          {row.map((brand, index) => (
            <div className="brand-tile" role="listitem" key={`${brand.name}-${index}`}>
              <img src={brandLogoSrc(brand.logo)} alt="" width="112" height="48" decoding="async" />
              <strong>{brand.name}</strong>
            </div>
          ))}
        </div>
      </div>;
    })}
  </section>;
}
