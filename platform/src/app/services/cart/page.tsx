import type { Metadata } from "next";
import { ServiceCheckout } from "@/components/service-checkout";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { getPaymentCard } from "@/lib/payment-card";
import { isPreviewMode } from "@/lib/preview-mode";
import { ServiceCartTitle } from "@/components/service-cart-title";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: { absolute: "Xizmatlar savati | Tecsecure" }, robots: { index: false, follow: false } };

/** The services cart and its checkout, kept apart from the products cart (/cart). */
export default async function ServiceCartPage() {
  const user = isPreviewMode ? null : await getCurrentUser();
  const [services, account, paymentCard] = isPreviewMode ? [[], null, null] as const : await Promise.all([
    prisma.service.findMany({ where: { status: "PUBLISHED", availability: true }, select: { id: true, name: true, startingPriceMinor: true } }),
    user?.role === "CUSTOMER" ? prisma.user.findUnique({ where: { id: user.id }, select: { phone: true } }) : null,
    getPaymentCard()
  ]);
  return <div className="container page-shell">
    <span className="eyebrow">Tecsecure</span>
    <h1 className="page-title"><ServiceCartTitle /></h1>
    <ServiceCheckout
      services={services.map((service) => ({ id: service.id, name: service.name, priceMinor: service.startingPriceMinor }))}
      canOrder={user?.role === "CUSTOMER"}
      signedIn={Boolean(user)}
      defaultPhone={account?.phone ?? ""}
      paymentCard={paymentCard}
    />
  </div>;
}
