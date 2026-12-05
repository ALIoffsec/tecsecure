"use client";

import { useSitePreferences } from "./site-preferences";
import { servicePriceWarning } from "@/lib/service-order-rules";

/** "The price shown is a starting price…", in the visitor's language. */
export function ServicePriceWarning({ className = "service-warning" }: { className?: string }) {
  const { locale } = useSitePreferences();
  return <p className={className} role="note">{servicePriceWarning[locale]}</p>;
}
