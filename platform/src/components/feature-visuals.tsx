"use client";

import Link from "next/link";
import { useOptionalSitePreferences } from "./site-preferences";
import { featureCopy } from "@/lib/feature-copy";

export function NotFoundView() {
  const locale = useOptionalSitePreferences()?.locale ?? "uz";
  const c = featureCopy[locale];
  return <section className="feature-not-found">
    <div className="feature-lamp-stars" aria-hidden="true"><i /><i /><i /></div>
    <div className="feature-lamp" aria-hidden="true">
      <i className="feature-lamp-cable" />
      <i className="feature-lamp-cover" />
      <i className="feature-lamp-in-cover"><i className="feature-lamp-bulb" /></i>
      <i className="feature-lamp-light" />
    </div>
    <div className="feature-not-found-card">
      <strong className="feature-not-found-code" aria-hidden="true">404</strong>
      <h1>{c.notFound}</h1>
      <p className="muted">{c.notFoundHint}</p>
      <div className="hero-actions"><Link href="/" className="button">{c.home}</Link><Link href="/search" className="button secondary">{c.search}</Link></div>
    </div>
  </section>;
}
