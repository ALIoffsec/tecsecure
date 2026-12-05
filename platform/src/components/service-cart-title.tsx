"use client";

import { useSitePreferences } from "./site-preferences";
import { serviceCartWords } from "./service-cart";

export function ServiceCartTitle() {
  const { locale } = useSitePreferences();
  return <>{serviceCartWords[locale].goToCart}</>;
}
