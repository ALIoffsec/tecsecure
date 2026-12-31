// One cart for products and services. Underneath they stay two orders (a delivery and a visit), so these rules say
// which of the two is placed first, which one gets the promo code and where the floating cart button shows.
// Pure, so every rule can be tested.

import { promoDiscountMinor, type PromoSettings } from "./promo-rules";
import { MAX_VISIT_DAYS_AHEAD, phoneValid, visitDateAllowed } from "./service-order-rules";

export type CartPart = "PRODUCT" | "SERVICE";

/** A code works on one purchase, so it goes to the part where it saves more (products when equal). */
export function promoPart(
  offer: Pick<PromoSettings, "percent" | "maxMinor"> & { scopes: Record<CartPart, boolean> },
  productMinor: number | null,
  serviceMinor: number
): CartPart {
  const saves = (part: CartPart, minor: number | null) => offer.scopes[part] && minor !== null ? promoDiscountMinor(minor, offer) : -1;
  return saves("SERVICE", serviceMinor) > saves("PRODUCT", productMinor) ? "SERVICE" : "PRODUCT";
}

/**
 * The order in which the parts are sent. The one with the promo code goes first: once any order exists the server
 * no longer counts the customer as new. Without a code products go first, as stock or a price can still stop them.
 */
export function placementOrder(hasProducts: boolean, hasServices: boolean, codeOn: CartPart | null): CartPart[] {
  const parts: CartPart[] = codeOn === "SERVICE" ? ["SERVICE", "PRODUCT"] : ["PRODUCT", "SERVICE"];
  return parts.filter(part => part === "PRODUCT" ? hasProducts : hasServices);
}

/** The visit address as one line; the services order has no separate region and city. */
export function visitAddress(region: string, city: string, address: string): string {
  return [region, city, address].map(part => part.trim()).filter(Boolean).join(", ").slice(0, 500);
}

export type VisitProblem = "ADDRESS" | "DATE" | "PHONE";

/** What the services order would refuse, found before anything is sent: otherwise only half of the cart is ordered. */
export function visitProblem(visit: { address: string; visitDate: string; phone: string }, now = new Date()): VisitProblem | null {
  if (visit.address.trim().length < 5) return "ADDRESS";
  if (!visitDateAllowed(visit.visitDate, now)) return "DATE";
  if (!phoneValid(visit.phone.trim())) return "PHONE";
  return null;
}

export { MAX_VISIT_DAYS_AHEAD };

const under = (pathname: string, prefixes: string[]) => prefixes.some(prefix => pathname === prefix || pathname.startsWith(`${prefix}/`));

/**
 * The floating cart: always in the shop and on the services pages, and on the other public pages (home first of all)
 * as soon as something is in the cart. Never over the cart itself, the desks, the cabinet, sign-in or lessons.
 */
export function showCartButton(pathname: string, count: number): boolean {
  if (under(pathname, ["/cart", "/services/cart", "/admin", "/staff", "/portal", "/login", "/register", "/learning", "/tg", "/shop"])) return false;
  return count > 0 || under(pathname, ["/products", "/services"]);
}
