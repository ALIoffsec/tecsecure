"use client";

import { hasChosenCity } from "@/components/location-pill";
import { cityById } from "@/lib/locations";
import { motionPreference } from "@/lib/motion";
import Link from "next/link";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { DeliveryMap } from "@/components/delivery-map";
import { clearCart, setQuantity, useCart } from "@/components/cart";
import { ProductMedia } from "@/components/product-media";
import { ToastMessage } from "@/components/toast-provider";
import { CurrencyPrice } from "./currency-context";
import { MediaUploader } from "./media-uploader";
import { useSitePreferences } from "./site-preferences";
import { UiIcon, type IconName } from "./ui-icon";
import { shopCopy } from "@/lib/shop-copy";
import { journeyCopy } from "@/lib/journey-copy";
import { siteCopy } from "@/lib/site-copy";
import type { CatalogMedia, QuotedProduct } from "@/lib/catalog-utils";
import { checkoutCopy } from "@/lib/checkout-copy";
import { productVariants } from "@/lib/product-i18n";
import { growthCopy } from "@/lib/growth-copy";
import { trackGoal } from "@/lib/analytics";
import { formatMinor } from "@/lib/format";
import { OriginalOrderButton } from "./original-order-button";
import { PromoCodeField, previewDiscountMinor, usePromoOffer } from "./first-purchase-promo";
import { startOrderMotion, type ButtonMotion } from "@/lib/button-motion";
import { deliveryOptions, deliveryTime, regionCodes, regionNames, tariffsConfigured, vatPart, type DeliveryMethod, type DeliveryTariffs, type RegionCode } from "@/lib/delivery";
import { toUzsMinor, type CurrencyRates } from "@/lib/currency";
import { formatNumber } from "@/lib/format";
import { placementOrder, promoPart, visitAddress, visitProblem, type CartPart } from "@/lib/mixed-cart";
import { serviceCartTotals, servicePriceWarning, serviceTotalText, type ServicePaymentMethod, type ServiceVisitSlot } from "@/lib/service-order-rules";
import { clearServiceCart, refreshServiceCart, useServiceCart } from "./service-cart";
import { newKey, serviceCheckoutWords, ServiceCheckout, ServiceConsent, ServiceLines, ServicePayment, ServiceWhen, type CatalogService, type PlacedService } from "./service-checkout";

type PreviewProduct = QuotedProduct & { name: string; description: string; translations?: unknown; slug: string; category: { slug: string } | null; assets: CatalogMedia[]; stockQuantity?: number | null; shop?: { name: string; slug: string } | null };

/** Shops ship their own goods and are paid through Tecsecure, so those goods are paid in advance. */
const shopWords = {
  uz: { seller: "Sotuvchi", prepay: "Do‘kon mahsulotlari uchun oldindan to‘lov kerak", prepayNote: "Savatda do‘kon mahsulotlari bor: ularni do‘kon o‘zi jo‘natadi, to‘lov esa oldindan Tecsecure orqali o‘tadi va do‘konga faqat siz olganingizdan keyin beriladi.", left: (n: number) => `Omborda ${n} dona` },
  ru: { seller: "Продавец", prepay: "Товары магазинов оплачиваются заранее", prepayNote: "В корзине есть товары магазинов: их отправляет сам магазин, а оплата заранее проходит через Tecsecure и переводится магазину только после получения.", left: (n: number) => `На складе ${n} шт.` },
  en: { seller: "Seller", prepay: "Shop goods are paid in advance", prepayNote: "Your cart has goods from shops: the shop ships them, and payment goes through Tecsecure in advance, reaching the shop only after you receive the order.", left: (n: number) => `${n} in stock` }
};
type Method = "CASH" | "CARD_ON_DELIVERY" | "CARD_TRANSFER" | "WALLET" | "BANK_TRANSFER" | "ONLINE_PAYME";
type CheckoutConfig = { tariffs: DeliveryTariffs; vat: "NONE" | "INCLUDED"; pickupAddress: string; rates: CurrencyRates | null };
const deliveryIcons: Record<DeliveryMethod, IconName> = { EXPRESS: "truck", COURIER: "box", PICKUP: "building" };
export type PaymentCard = { number: string; holder: string; bank: string };

/** Texts for a cart that holds products and services at once. */
const mixedWords = {
  uz: { toServices: "Xizmatlarga o‘tish", products: "Mahsulotlar", services: "Xizmatlar", productPay: "Mahsulotlar uchun to‘lov", both: "Mahsulot va xizmat ikkita raqam bilan qabul qilinadi: biri yetkazib beriladi, ikkinchisiga mutaxassis keladi.", productLeft: "Xizmat buyurtmasi qabul qilindi, lekin mahsulot buyurtmasi yuborilmadi. Mahsulotlar savatda turibdi.", serviceLeft: "Mahsulot buyurtmasi qabul qilindi, lekin xizmat buyurtmasi yuborilmadi. Xizmatlar savatda turibdi.", sendRest: "Qolganini yuborish" },
  ru: { toServices: "К услугам", products: "Товары", services: "Услуги", productPay: "Оплата товаров", both: "Товары и услуги оформляются под двумя номерами: товары доставят, а для услуг приедет специалист.", productLeft: "Заказ на услуги принят, но заказ на товары не отправлен. Товары остались в корзине.", serviceLeft: "Заказ на товары принят, но заказ на услуги не отправлен. Услуги остались в корзине.", sendRest: "Отправить остальное" },
  en: { toServices: "Go to services", products: "Products", services: "Services", productPay: "Paying for products", both: "Products and services get two numbers: the products are delivered, and a specialist comes for the services.", productLeft: "The services order was received, but the products order was not sent. The products are still in your cart.", serviceLeft: "The products order was received, but the services order was not sent. The services are still in your cart.", sendRest: "Send the rest" }
} as const;
type PlacedProduct = { id: string; reference: string; method: Method };
type Placed = { product?: PlacedProduct; service?: PlacedService };

const REMEMBER_KEY = "tecsecure-checkout";

function Steps({ current, reached, onSelect, label }: { current: number; reached: number; onSelect: (step: 1 | 2 | 3) => void; label: string }) {
  const { locale } = useSitePreferences();
  const items = checkoutCopy[locale].steps;
  return <ol className="shop-steps" aria-label={label}>
    {items.map((name, i) => {
      const step = (i + 1) as 1 | 2 | 3;
      return <li key={name} className={step === current ? "is-active" : step < current ? "is-done" : ""} aria-current={step === current ? "step" : undefined}>
        <button type="button" disabled={step > reached || step === current} onClick={() => onSelect(step)}><span>{name}</span></button>
      </li>;
    })}
  </ol>;
}

export function CartCheckout({ canOrder = false, signedIn = false, customer, walletBalance = 0, paymentCard = null, paymeEnabled = false, bankEnabled = false, services = null }: {
  canOrder?: boolean;
  signedIn?: boolean;
  customer?: { name: string; phone: string | null } | null;
  walletBalance?: number;
  paymentCard?: PaymentCard | null;
  paymeEnabled?: boolean;
  bankEnabled?: boolean;
  /** The services on sale, to refresh the ones in the cart; null when they could not be read. */
  services?: CatalogService[] | null;
}) {
  const { locale } = useSitePreferences();
  const c = shopCopy[locale];
  const d = checkoutCopy[locale];
  const g = growthCopy[locale].b2b;
  const copy = siteCopy[locale];
  const journey = journeyCopy[locale];
  const lines = useCart();
  const sw = serviceCheckoutWords[locale];
  const x = mixedWords[locale];
  const serviceLines = useServiceCart();
  const hasServices = serviceLines.length > 0;
  const serviceTotals = serviceCartTotals(serviceLines);
  const [visit, setVisit] = useState<{ date: string; slot: ServiceVisitSlot; method: ServicePaymentMethod; agreed: boolean }>({ date: "", slot: "09-12", method: "CASH", agreed: false });
  const [serviceKey, setServiceKey] = useState("");
  useEffect(() => { setServiceKey(newKey()); }, []);
  // Prices and names follow the database; services that were switched off leave the cart.
  useEffect(() => { if (services) refreshServiceCart(services); }, [services]);
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [reached, setReached] = useState(1);
  const [form, setForm] = useState({ recipientName: customer?.name ?? "", phone: customer?.phone ?? "", city: "", address: "", note: "" });
  const [region, setRegion] = useState<RegionCode | "">("");
  const [delivery, setDelivery] = useState<DeliveryMethod | null>(null);
  const [config, setConfig] = useState<CheckoutConfig | null>(null);
  const [coords, setCoords] = useState<[number, number] | null>(null);
  const [method, setMethod] = useState<Method>("CASH");
  const [buyer, setBuyer] = useState<{ type: "INDIVIDUAL" | "COMPANY"; companyName: string; companyTin: string }>({ type: "INDIVIDUAL", companyName: "", companyTin: "" });
  const [proof, setProof] = useState<string[]>([]);
  const [promoCode, setPromoCode] = useState("");
  const promoOffer = usePromoOffer();
  const [paymentReference, setPaymentReference] = useState("");
  const [copied, setCopied] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [done, setDone] = useState<(Placed & { failed?: CartPart; reason?: string }) | null>(null);
  // What this visit has ordered already, so the last screen names both orders when they were sent one by one.
  const [placed, setPlaced] = useState<Placed>({});
  const [preview, setPreview] = useState<PreviewProduct[] | null>(null);
  const [previewError, setPreviewError] = useState("");
  const [version, setVersion] = useState(0);
  const orderButton = useRef<HTMLButtonElement>(null);
  const top = useRef<HTMLDivElement>(null);
  const animation = useRef<ButtonMotion | null>(null);
  useEffect(() => () => animation.current?.cancel(), []);

  // Returning customers should not retype where they live.
  useEffect(() => {
    try {
      const saved = JSON.parse(window.localStorage.getItem(REMEMBER_KEY) ?? "null") as (Partial<typeof form> & { region?: string }) | null;
      if (saved) setForm(current => ({ ...current, phone: current.phone || saved.phone || "", city: saved.city || current.city, address: saved.address || "" }));
      if (saved?.region && (regionCodes as readonly string[]).includes(saved.region)) setRegion(saved.region as RegionCode);
      // Otherwise the city picked on the home page fills the region and the city (delivery prices follow the region).
      else if (hasChosenCity()) {
        const picked = cityById(window.localStorage.getItem("tecsecure-city"));
        if (picked) { setRegion(picked.region); setForm(current => ({ ...current, city: current.city || picked.name[locale] })); }
      }
    } catch { /* storage may be unavailable; the form simply starts empty */ }
  }, []);

  const ids = lines.map(line => line.productId).join(",");
  useEffect(() => {
    if (!ids) { setPreview(null); return; }
    const controller = new AbortController();
    setPreview(null);
    setPreviewError("");
    fetch("/api/orders/preview", { method: "POST", headers: { "Content-Type": "application/json" }, signal: controller.signal, body: JSON.stringify({ ids: ids.split(",") }) })
      .then(async response => {
        const data = await response.json();
        if (!response.ok || !Array.isArray(data.products)) throw new Error(data.error ?? journey.mediaError);
        if (!controller.signal.aborted) { setPreview(data.products); setConfig(data.checkout ?? null); }
      }).catch((issue: unknown) => {
        if (!controller.signal.aborted) setPreviewError(issue instanceof Error ? issue.message : journey.mediaError);
      });
    return () => controller.abort();
  }, [ids, version, journey.mediaError]);

  const update = (key: keyof typeof form) => (e: { target: { value: string } }) => setForm((f) => ({ ...f, [key]: e.target.value }));
  const count = lines.reduce((s, l) => s + l.quantity, 0);
  const byId = new Map(preview?.map(product => [product.id, product]));
  const unavailable = preview !== null && lines.some(line => !byId.has(line.productId) || byId.get(line.productId)?.stockStatus === "OUT_OF_STOCK");
  const subtotals = new Map<string, number>();
  for (const line of lines) {
    const product = byId.get(line.productId);
    if (product && product.priceMinor !== null) subtotals.set(product.currency, (subtotals.get(product.currency) ?? 0) + product.priceMinor * line.quantity);
  }
  const unpriced = Boolean(preview?.some(product => product.priceMinor === null));
  // The same arithmetic as the order route: goods in so'm at the server's rate, then delivery from the saved tariffs.
  let itemsMinor: number | null = preview && !unpriced ? 0 : null;
  for (const line of lines) {
    const product = byId.get(line.productId);
    const unit = product && product.priceMinor !== null ? toUzsMinor(product.priceMinor, product.currency, config?.rates ?? null) : null;
    itemsMinor = itemsMinor === null || unit === null ? null : itemsMinor + unit * line.quantity;
  }
  const foreign = Boolean(preview?.some(product => product.currency !== "UZS" && product.priceMinor !== null));
  const configured = config ? tariffsConfigured(config.tariffs) : false;
  const options = config && region ? deliveryOptions(config.tariffs, region, itemsMinor) : [];
  const chosenDelivery = options.find(option => option.method === delivery) ?? null;
  const deliveryFee = options.length > 0 ? chosenDelivery?.feeMinor ?? null : null;
  const totalMinor = itemsMinor === null || (options.length > 0 && !chosenDelivery) ? null : itemsMinor + (deliveryFee ?? 0);
  // The first-purchase discount as the server will work it out; what is paid (card, wallet, Payme) is after it.
  // The code works on one purchase: with services in the cart too, the part where it saves more gets it.
  const codeOn: CartPart = hasServices && promoOffer ? promoPart(promoOffer, totalMinor, serviceTotals.totalMinor) : "PRODUCT";
  const discountMinor = promoCode && promoOffer && codeOn === "PRODUCT" && totalMinor !== null ? previewDiscountMinor(totalMinor, promoOffer) : 0;
  const serviceDiscountMinor = promoCode && promoOffer && codeOn === "SERVICE" ? previewDiscountMinor(serviceTotals.totalMinor, promoOffer) : 0;
  const serviceMinor = serviceTotals.totalMinor - serviceDiscountMinor;
  const payableMinor = totalMinor === null ? null : totalMinor - discountMinor;
  const singleTotal: [string, number] | null = payableMinor !== null ? ["UZS", payableMinor] : null;
  const canPrepay = singleTotal !== null;
  const walletTotal = payableMinor;
  const walletEnough = walletTotal !== null && walletBalance >= walletTotal;
  const transferReady = method !== "CARD_TRANSFER" || proof.length > 0;
  const hasLocation = delivery === "PICKUP" || Boolean(coords) || form.address.trim().length >= 5 || form.note.trim().length >= 5;

  // A new region starts from its first method (delivery to the door before pickup); otherwise keep a choice the
  // region still offers, so a pickup chosen only because one region had nothing else does not follow the customer.
  const optionKey = options.map(option => option.method).join(",");
  const choiceRegion = useRef(region);
  useEffect(() => {
    const available = optionKey ? optionKey.split(",") as DeliveryMethod[] : [];
    const regionChanged = choiceRegion.current !== region;
    choiceRegion.current = region;
    setDelivery(current => !regionChanged && current && available.includes(current) ? current : available[0] ?? null);
  }, [optionKey, region]);

  const hasShopGoods = Boolean(preview?.some(product => product.shop));
  // A method can stop being valid when the cart changes while the customer is on the last step;
  // with shop goods in the cart the fallback is the first way to pay in advance, not cash.
  useEffect(() => {
    const prepaidOk: Record<string, boolean> = {
      CARD_TRANSFER: canPrepay && Boolean(paymentCard), WALLET: walletEnough, ONLINE_PAYME: paymeEnabled && walletTotal !== null,
      BANK_TRANSFER: bankEnabled && buyer.type === "COMPANY" && canPrepay
    };
    const invalid = (method in prepaidOk && !prepaidOk[method]) || (hasShopGoods && (method === "CASH" || method === "CARD_ON_DELIVERY"));
    if (!invalid) return;
    const fallback = hasShopGoods ? (Object.keys(prepaidOk).find(key => prepaidOk[key]) as Method | undefined) : "CASH";
    if (fallback && fallback !== method) setMethod(fallback);
  }, [method, canPrepay, paymentCard, walletEnough, bankEnabled, paymeEnabled, buyer.type, walletTotal, hasShopGoods]);

  const visitPlace = visitAddress(region ? regionNames[locale][region] : "", form.city, form.address);

  function goTo(next: 1 | 2 | 3) {
    setError("");
    setStep(next);
    setReached(value => Math.max(value, next));
    top.current?.scrollIntoView({ behavior: motionPreference().matches ? "auto" : "smooth", block: "start" });
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (step === 1) { if (preview && !unavailable) goTo(2); return; }
    if (step === 2) {
      if (configured && (!region || (options.length > 0 && !chosenDelivery))) { setError(d.regionNeeded); return; }
      if (!hasLocation) { setError(d.locationNeeded); return; }
      if (hasServices) {
        const problem = visitProblem({ address: form.address, visitDate: visit.date, phone: form.phone });
        if (problem) { setError(problem === "ADDRESS" ? sw.addressNeeded : problem === "DATE" ? sw.dateNeeded : sw.phoneNeeded); return; }
      }
      if (buyer.type === "COMPANY" && !/^\d{9}$/.test(buyer.companyTin)) { setError(g.tinInvalid); return; }
      goTo(3);
      return;
    }
    if (busy) return;
    if (!canOrder || !preview || unavailable) { setError(c.changed); return; }
    if (!transferReady) { setError(d.receiptRequired); return; }
    if (hasServices && !visit.agreed) { setError(sw.consentNeeded); return; }
    setBusy(true);
    setError("");
    let sent: Placed = placed;
    let doneParts = 0;
    try {
      if (orderButton.current) animation.current = startOrderMotion(orderButton.current);
      for (const part of placementOrder(true, hasServices, promoCode ? codeOn : null)) {
        const answer = part === "PRODUCT" ? await placeProducts(preview) : await placeServices();
        if ("error" in answer) {
          if (doneParts === 0) { setError(answer.error); return; }
          // One order exists already: say so, and keep only the other part in the cart.
          finish(sent, part, answer.error);
          return;
        }
        sent = { ...sent, ...answer };
        doneParts += 1;
      }
      await animation.current?.complete();
      finish(sent);
      // The card is typed on Payme's own page, never here.
      if (method === "ONLINE_PAYME" && sent.product) window.location.assign(`/api/orders/${sent.product.id}/payme?l=${locale}`);
    } finally {
      animation.current?.cancel();
      animation.current = null;
      setBusy(false);
    }
  }

  /** The last screen. The carts are emptied only here, so the form stays whole while the second order is on its way. */
  function finish(sent: Placed, failed?: CartPart, reason?: string) {
    setPlaced(sent);
    setPromoCode("");
    setDone({ ...sent, failed, reason });
    if (failed !== "PRODUCT") clearCart();
    if (failed !== "SERVICE") { clearServiceCart(); setServiceKey(newKey()); }
  }

  async function placeProducts(products: PreviewProduct[]): Promise<{ product: PlacedProduct } | { error: string }> {
    try {
      const response = await fetch("/api/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...form,
          paymentMethod: method,
          customerType: buyer.type,
          companyName: buyer.type === "COMPANY" ? buyer.companyName : undefined,
          companyTin: buyer.type === "COMPANY" ? buyer.companyTin : undefined,
          paymentReference: method === "CARD_TRANSFER" ? paymentReference : undefined,
          paymentProofMediaId: method === "CARD_TRANSFER" ? proof[0] : undefined,
          expectedProducts: products.map(({ id, priceMinor, currency, stockStatus }) => ({ id, priceMinor, currency, stockStatus })),
          ...(region ? { region } : {}),
          ...(chosenDelivery ? { deliveryMethod: chosenDelivery.method } : {}),
          expectedDeliveryFeeMinor: deliveryFee,
          expectedTotalMinor: totalMinor,
          ...(promoCode && codeOn === "PRODUCT" ? { promoCode } : {}),
          latitude: coords?.[0] ?? null,
          longitude: coords?.[1] ?? null,
          items: lines.map((l) => ({ productId: l.productId, quantity: l.quantity }))
        })
      });
      const data = await response.json();
      if (response.status === 401) return { error: c.signInOrder };
      if (!response.ok) {
        if (data.code === "PROMO_REFUSED") setPromoCode("");
        if (response.status === 409) setVersion(value => value + 1);
        return { error: data.code === "CATALOG_CHANGED" ? c.changed : data.code === "TOTAL_CHANGED" ? d.totalChanged : data.code === "WALLET_BALANCE_TOO_LOW" ? d.walletShort : data.error ?? d.fail };
      }
      if (typeof data.order?.reference !== "string" || !data.order.reference.trim()) return { error: d.fail };
      try { window.localStorage.setItem(REMEMBER_KEY, JSON.stringify({ phone: form.phone, city: form.city, address: form.address, region })); } catch { /* optional convenience */ }
      trackGoal("order_placed");
      return { product: { id: data.order.id, reference: data.order.reference, method } };
    } catch {
      return { error: d.network };
    }
  }

  async function placeServices(): Promise<{ service: PlacedService } | { error: string }> {
    try {
      const response = await fetch("/api/service-orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          lines: serviceLines.map((line) => ({ serviceId: line.serviceId, quantity: line.quantity })),
          address: visitPlace, latitude: coords?.[0] ?? null, longitude: coords?.[1] ?? null,
          visitDate: visit.date, visitSlot: visit.slot, phone: form.phone, note: form.note, paymentMethod: visit.method,
          acceptTerms: visit.agreed, idempotencyKey: serviceKey, promoCode: codeOn === "SERVICE" ? promoCode : ""
        })
      });
      const data = await response.json();
      if (!response.ok) {
        if (data.code === "PROMO_REFUSED") setPromoCode("");
        return { error: typeof data.error === "string" ? data.error : sw.failed };
      }
      return { service: { reference: data.order.request.reference, requestId: data.order.request.id } };
    } catch {
      return { error: d.network };
    }
  }

  async function copyCard() {
    if (!paymentCard) return;
    try {
      await navigator.clipboard.writeText(paymentCard.number.replace(/\s/g, ""));
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch { setCopied(false); }
  }

  if (done) {
    const { product, service, failed } = done;
    return <>
      {product && <Steps current={4} reached={0} onSelect={() => {}} label={d.stepsLabel} />}
      <div className="panel-card stack checkout-done" role="status">
        <svg className="order-accepted-mark" viewBox="0 0 40 40" aria-hidden="true"><circle cx="20" cy="20" r="18" /><path d="m11 20 6 6 12-13" /></svg>
        <h2>{d.accepted}</h2>
        {product && <>
          <p>{service ? x.products : d.reference}: <strong>{product.reference}</strong></p>
          <p className="muted">{product.method === "BANK_TRANSFER" ? g.nextBank : product.method === "ONLINE_PAYME" ? g.nextOnline : d.next[product.method]}</p>
        </>}
        {service && <>
          <p>{product ? x.services : d.reference}: <strong>{service.reference}</strong></p>
          <p className="muted">{sw.doneHint}</p>
        </>}
        {failed && <div className="shop-price-notice checkout-left" role="alert">
          <p>{failed === "PRODUCT" ? x.productLeft : x.serviceLeft}</p>
          {done.reason && <p className="small">{done.reason}</p>}
          <button type="button" className="button" onClick={() => setDone(null)}>{x.sendRest}</button>
        </div>}
        <div className="checkout-done-actions">
          {product?.method === "BANK_TRANSFER" && <Link className="button" href={`/portal/orders/${product.id}/invoice`}>{g.invoice}</Link>}
          {product?.method === "ONLINE_PAYME" && <a className="button" href={`/api/orders/${product.id}/payme?l=${locale}`}>{g.onlineGo}</a>}
          {product && <Link className="button" href={`/portal/orders/${product.id}`}>{d.track}</Link>}
          {service && <Link className={product ? "button secondary" : "button"} href={`/portal/requests/${encodeURIComponent(service.requestId)}`}>{sw.openRequest}</Link>}
          {!failed && product && <Link className="button ghost" href="/products">{d.continue}</Link>}
        </div>
      </div>
    </>;
  }
  if (lines.length === 0 && hasServices) {
    return <ServiceCheckout canOrder={canOrder} signedIn={signedIn} defaultPhone={form.phone} paymentCard={paymentCard}
      draft={{ address: form.address.trim() ? visitPlace : "", coords, visitDate: visit.date, visitSlot: visit.slot, phone: form.phone, note: form.note, method: visit.method, key: serviceKey }}
      onPlaced={service => finish({ ...placed, service })} />;
  }
  if (lines.length === 0) {
    return <div className="empty-state checkout-empty">
      <UiIcon name="box" size={40} />
      <p><strong>{d.empty}</strong></p>
      <p>{d.emptyHint}</p>
      <div className="checkout-done-actions">
        <Link className="button" href="/products">{c.back}</Link>
        <Link className="button secondary" href="/services">{x.toServices}</Link>
      </div>
    </div>;
  }

  const methods: { id: Method; icon: IconName; title: string; hint: string; disabled?: boolean; note?: string }[] = [
    { id: "CASH", icon: "wallet", title: d.methods.cash.title, hint: d.methods.cash.hint, disabled: hasShopGoods, note: hasShopGoods ? shopWords[locale].prepay : undefined },
    { id: "CARD_ON_DELIVERY", icon: "creditCard", title: d.methods.terminal.title, hint: d.methods.terminal.hint, disabled: hasShopGoods, note: hasShopGoods ? shopWords[locale].prepay : undefined },
    { id: "CARD_TRANSFER", icon: "send", title: d.methods.transfer.title, hint: d.methods.transfer.hint, disabled: !canPrepay || !paymentCard, note: !paymentCard ? d.transferOff : !canPrepay ? d.prepayNeedsPrice : undefined },
    { id: "WALLET", icon: "wallet", title: d.methods.wallet.title, hint: `${d.balance}: ${formatMinor(walletBalance, "UZS", locale)}`, disabled: !walletEnough, note: walletTotal === null ? d.prepayNeedsPrice : !walletEnough ? d.walletShort : undefined },
    ...(paymeEnabled ? [{ id: "ONLINE_PAYME" as Method, icon: "creditCard" as IconName, title: g.online.title, hint: g.online.hint, disabled: walletTotal === null, note: walletTotal === null ? d.prepayNeedsPrice : undefined }] : []),
    ...(bankEnabled ? [{ id: "BANK_TRANSFER" as Method, icon: "receipt" as IconName, title: g.bank.title, hint: g.bank.hint, disabled: buyer.type !== "COMPANY" || !canPrepay, note: buyer.type !== "COMPANY" ? g.companyOnly : !canPrepay ? d.prepayNeedsPrice : undefined }] : [])
  ];
  const chosen = methods.find(item => item.id === method);

  return <div ref={top} className="checkout">
    <Steps current={step} reached={reached} onSelect={goTo} label={d.stepsLabel} />
    {!canOrder && <div className="shop-price-notice">
      <p>{signedIn ? d.staffCannotOrder : c.signInOrder}</p>
      {!signedIn && <Link className="button" href="/login?next=%2Fcart">{locale === "uz" ? "Hisobga kirish" : locale === "ru" ? "Войти" : "Sign in"}</Link>}
    </div>}
    <form onSubmit={submit} className="shop-checkout">
      <div className="checkout-main" key={step}>
        {step === 1 && <section className="panel-card">
          <h2>{d.products} ({count})</h2>
          {lines.map((line) => <div className="shop-line" key={line.productId}>
            <ProductMedia assets={byId.get(line.productId)?.assets ?? []} title={line.name} slug={line.slug} categorySlug={line.categorySlug} />
            <div>
              <Link href={`/products/${line.slug}`}>{byId.get(line.productId) ? productVariants(byId.get(line.productId)!)[locale].name : line.name}</Link>
              <div className="shop-line-price">{byId.get(line.productId)?.priceMinor != null ? <CurrencyPrice amountMinor={byId.get(line.productId)!.priceMinor! * line.quantity} currency={byId.get(line.productId)!.currency} /> : c.priceRequest}</div>
              {byId.get(line.productId)?.shop && <div className="small muted">{shopWords[locale].seller}: <Link href={`/s/${byId.get(line.productId)!.shop!.slug}`}>{byId.get(line.productId)!.shop!.name}</Link></div>}
              {(() => { const left = byId.get(line.productId)?.stockQuantity; return left !== null && left !== undefined && line.quantity > left ? <p role="status">{shopWords[locale].left(left)}</p> : null; })()}
              {preview && (!byId.has(line.productId) || byId.get(line.productId)?.stockStatus === "OUT_OF_STOCK") && <p role="status">{c.OUT_OF_STOCK}</p>}
            </div>
            <div className="shop-line-tools">
            <div className="shop-qty">
              <button type="button" onClick={() => setQuantity(line.productId, line.quantity - 1)} aria-label={`${d.decrease}: ${line.name}`}>−</button>
              <span aria-live="polite">{line.quantity}</span>
              <button type="button" onClick={() => setQuantity(line.productId, line.quantity + 1)} aria-label={`${d.increase}: ${line.name}`}>+</button>
            </div>
            <button type="button" className="small cart-remove" onClick={() => setQuantity(line.productId, 0)}>{c.remove}</button>
            </div>
          </div>)}
        </section>}
        {step === 1 && hasServices && <>
          <ServiceLines />
          <p className="small muted checkout-both">{x.both}</p>
        </>}

        {step === 2 && <>
          <section className="panel-card stack shop-address-card">
            <div><h2>{d.addressTitle}</h2><p className="small muted">{d.addressHint}</p></div>
            <label className="shop-field"><span>{d.region}</span>
              <select required={configured} value={region} onChange={event => {
                const next = event.target.value as RegionCode | "";
                setRegion(next);
                setError("");
                // The capital is a city of its own, so its name can be filled in; elsewhere the town is the customer's to type.
                if (next === "TASHKENT_CITY") setForm(current => current.city.trim() ? current : { ...current, city: "Toshkent" });
              }} autoComplete="address-level1">
                <option value="">{d.chooseRegion}</option>
                {regionCodes.map(code => <option key={code} value={code}>{regionNames[locale][code]}</option>)}
              </select>
            </label>
            {(delivery !== "PICKUP" || hasServices) && <DeliveryMap value={coords} address={form.address} onChange={(point, address, place) => {
              setCoords(point);
              // The point decides the region (and so the delivery price) and the town; the street stays the customer's.
              if (place) { setRegion(place.region); setError(""); }
              setForm((f) => ({ ...f, address: address ?? f.address, city: place?.town || f.city }));
            }} />}
            <div className="shop-field-row">
              <label className="shop-field"><span>{d.city}</span><input required minLength={2} value={form.city} onChange={update("city")} maxLength={80} autoComplete="address-level2" /></label>
              {(delivery !== "PICKUP" || hasServices) && <label className="shop-field"><span>{d.address}</span><input required={hasServices} minLength={hasServices ? 5 : undefined} placeholder={d.addressPlaceholder} value={form.address} onChange={update("address")} maxLength={300} autoComplete="street-address" /></label>}
            </div>
          </section>
          {region && <section className="panel-card stack checkout-delivery">
            <div><h2>{d.deliveryTitle}</h2><p className="small muted">{d.deliveryHint}</p></div>
            {options.length === 0
              ? <p className="code-note" role="status">{d.agreed}</p>
              : <div className="pay-methods" role="radiogroup" aria-label={d.deliveryTitle}>
                {options.map(option => <label className="pay-method" key={option.method} data-selected={delivery === option.method}>
                  <input type="radio" name="deliveryMethod" value={option.method} checked={delivery === option.method} onChange={() => { setDelivery(option.method); setError(""); }} />
                  <span className="pay-method-icon"><UiIcon name={deliveryIcons[option.method]} size={22} /></span>
                  <span className="pay-method-text">
                    <strong>{d.delivery[option.method].title}</strong>
                    <span>{option.method === "PICKUP" && config?.pickupAddress ? `${d.pickupAt}: ${config.pickupAddress}` : `${d.delivery[option.method].hint} · ${deliveryTime(option.days, locale)}`}</span>
                  </span>
                  <span className="delivery-fee">{option.feeMinor === 0 ? d.free : formatMinor(option.feeMinor, "UZS", locale)}</span>
                </label>)}
              </div>}
          </section>}
          {hasServices && <section className="panel-card stack">
            <h2>{sw.visitWithProducts}</h2>
            <ServiceWhen visitDate={visit.date} visitSlot={visit.slot} onDate={date => { setVisit(current => ({ ...current, date })); setError(""); }} onSlot={slot => setVisit(current => ({ ...current, slot }))} />
          </section>}
          <section className="panel-card stack shop-contact-card">
            <div><h2>{d.contactTitle}</h2><p className="small muted">{d.contactHint}</p></div>
            <div className="buyer-type">
              <span className="small muted">{g.who}</span>
              <div className="segmented" role="group" aria-label={g.who}>
                <button type="button" aria-pressed={buyer.type === "INDIVIDUAL"} onClick={() => setBuyer(current => ({ ...current, type: "INDIVIDUAL" }))}>{g.person}</button>
                <button type="button" aria-pressed={buyer.type === "COMPANY"} onClick={() => setBuyer(current => ({ ...current, type: "COMPANY" }))}>{g.company}</button>
              </div>
            </div>
            {buyer.type === "COMPANY" && <div className="shop-field-row">
              <label className="shop-field"><span>{g.companyName}</span><input required minLength={2} maxLength={160} value={buyer.companyName} onChange={event => setBuyer(current => ({ ...current, companyName: event.target.value }))} autoComplete="organization" /></label>
              <label className="shop-field"><span>{g.tin}</span><input required inputMode="numeric" pattern="[0-9]{9}" maxLength={9} value={buyer.companyTin} onChange={event => setBuyer(current => ({ ...current, companyTin: event.target.value.replace(/\D/g, "") }))} /></label>
            </div>}
            <div className="shop-field-row">
              <label className="shop-field"><span>{d.name}</span><input required minLength={2} value={form.recipientName} onChange={update("recipientName")} maxLength={120} autoComplete="name" /></label>
              <label className="shop-field"><span>{d.phone}</span><input required minLength={7} type="tel" placeholder="+998 90 123 45 67" value={form.phone} onChange={update("phone")} maxLength={30} inputMode="tel" autoComplete="tel" /></label>
            </div>
            <label className="shop-field"><span>{d.note}</span><textarea value={form.note} onChange={update("note")} maxLength={500} rows={3} /></label>
          </section>
        </>}

        {step === 3 && <section className="panel-card stack checkout-payment">
          <div><h2>{hasServices ? x.productPay : d.paymentTitle}</h2><p className="small muted">{d.paymentHint}</p>{hasShopGoods && <p className="small shop-price-notice">{shopWords[locale].prepayNote}</p>}</div>
          <div className="pay-methods" role="radiogroup" aria-label={d.paymentTitle}>
            {methods.map(item => <label className="pay-method" key={item.id} data-selected={method === item.id} data-disabled={item.disabled ? "true" : undefined}>
              <input type="radio" name="paymentMethod" value={item.id} checked={method === item.id} disabled={item.disabled} onChange={() => { setMethod(item.id); setError(""); }} />
              <span className="pay-method-icon"><UiIcon name={item.icon} size={22} /></span>
              <span className="pay-method-text"><strong>{item.title}</strong><span>{item.note ?? item.hint}</span></span>
              <span className="pay-method-dot" aria-hidden="true" />
            </label>)}
            {!paymeEnabled && <div className="pay-method" data-disabled="true" aria-disabled="true">
              <span className="pay-method-icon"><UiIcon name="creditCard" size={22} /></span>
              <span className="pay-method-text"><strong>{d.methods.online.title}</strong><span>{d.methods.online.hint}</span></span>
              <span className="pay-method-soon">{d.soon}</span>
            </div>}
          </div>

          {method === "CARD_TRANSFER" && paymentCard && <div className="pay-transfer">
            <ol className="pay-transfer-steps">{d.transferSteps.map(item => <li key={item}>{item}</li>)}</ol>
            <div className="pay-card">
              <span className="pay-card-bank">{paymentCard.bank || "Tecsecure"}</span>
              <strong className="pay-card-number">{paymentCard.number}</strong>
              <div className="pay-card-foot">
                <span>{paymentCard.holder}</span>
                <button type="button" className="button secondary" onClick={() => void copyCard()}>{copied ? copy.common.copied : copy.common.copy}</button>
              </div>
            </div>
            {singleTotal && <p className="pay-amount">{d.toTransfer}: <strong>{formatMinor(singleTotal[1], singleTotal[0], locale)}</strong></p>}
            <MediaUploader scope="WALLET" value={proof} onChange={setProof} />
            <label className="shop-field"><span>{d.transferNote}</span><input value={paymentReference} onChange={event => setPaymentReference(event.target.value)} maxLength={160} placeholder={d.transferNotePlaceholder} /></label>
          </div>}

          {method === "WALLET" && walletTotal !== null && <p className="pay-amount">{d.afterPayment}: <strong>{formatMinor(walletBalance - walletTotal, "UZS", locale)}</strong></p>}
          {!walletEnough && <Link className="text-link small" href="/portal/wallet">{d.topUp}</Link>}

          {hasServices && <div className="stack checkout-service-pay">
            <div><h2>{sw.withProducts}</h2><p className="small muted">{sw.withProductsHint}</p></div>
            <ServicePayment method={visit.method} onChange={next => setVisit(current => ({ ...current, method: next }))} paymentCard={paymentCard} />
            <p className="service-warning" role="note"><UiIcon name="alert" size={18} /> {servicePriceWarning[locale]}</p>
            <ServiceConsent agreed={visit.agreed} onChange={agreed => { setVisit(current => ({ ...current, agreed })); setError(""); }} />
          </div>}

          {canOrder && <PromoCodeField scope={codeOn} totalMinor={codeOn === "SERVICE" ? serviceTotals.totalMinor : totalMinor} value={promoCode} onChange={setPromoCode} />}
          <ToastMessage message={error} variant="error" />
          <OriginalOrderButton ref={orderButton} busy={busy} disabled={busy || !preview || unavailable || !canOrder || !transferReady || (hasServices && (!visit.agreed || !serviceKey))} label={d.submit} pending={d.sending} success={d.accepted} />
          {!transferReady && <p className="small muted checkout-hint">{d.receiptRequired}</p>}
        </section>}

        {step !== 3 && <ToastMessage message={error} variant="error" />}
      </div>

      <aside className="shop-summary">
        <h2>{d.summary}</h2>
        <div className="row"><span>{d.count}</span><strong>{count}</strong></div>
        {step > 1 && <div className="row"><span>{d.location}</span><strong>{coords ? d.chosen : form.address ? d.manual : "—"}</strong></div>}
        {step === 3 && chosen && <div className="row"><span>{copy.orders.payment}</span><strong>{chosen.title}</strong></div>}
        {preview && itemsMinor !== null && <div className="row"><span>{d.itemsRow}</span><strong>{formatMinor(itemsMinor, "UZS", locale)}</strong></div>}
        {preview && itemsMinor === null && [...subtotals].map(([currency, total]) => <div className="row" key={currency}><span>{d.itemsRow}</span><strong><CurrencyPrice amountMinor={total} currency={currency} /></strong></div>)}
        {step > 1 && region && <div className="row"><span>{d.deliveryRow}</span><strong>{options.length === 0 ? "—" : deliveryFee === null ? "—" : deliveryFee === 0 ? d.free : formatMinor(deliveryFee, "UZS", locale)}</strong></div>}
        {discountMinor > 0 && <div className="row checkout-discount"><span>{promoCode}</span><strong>−{formatMinor(discountMinor, "UZS", locale)}</strong></div>}
        {hasServices && <div className="row"><span>{sw.serviceRow}</span><strong>{serviceTotalText(serviceTotals.totalMinor, serviceTotals.unpriced, locale)}</strong></div>}
        {serviceDiscountMinor > 0 && <div className="row checkout-discount"><span>{promoCode}</span><strong>−{formatMinor(serviceDiscountMinor, "UZS", locale)}</strong></div>}
        {payableMinor !== null && <div className="row checkout-total"><span>{d.totalRow}</span><strong>{hasServices ? serviceTotalText(payableMinor + serviceMinor, serviceTotals.unpriced, locale) : formatMinor(payableMinor, "UZS", locale)}</strong></div>}
        {payableMinor !== null && !hasServices && config?.vat === "INCLUDED" && <p className="small muted checkout-vat">{d.vatIncluded}: {formatMinor(vatPart(payableMinor), "UZS", locale)}</p>}
        {foreign && config?.rates && <p className="small muted">{d.rateNote.replace("{rate}", formatNumber(config.rates.rates.USD, 2)).replace("{date}", config.rates.date)}</p>}
        {foreign && config && !config.rates && <p className="small">{d.noRate}</p>}
        {step > 1 && region && options.length === 0 && <p className="small muted">{d.agreed}</p>}
        {unpriced && <p className="small">{c.pendingPrice}</p>}
        {!preview && !previewError && <p role="status" className="small muted">{d.sending}</p>}
        {/* "Agreed before confirmation" is only true while no tariffs are set. */}
        {config && !configured && <p className="small muted">{journey.deliveryNote}</p>}
        <Link className="text-link small" href="/terms">{journey.terms}</Link>
        {previewError && <><p role="alert">{previewError}</p><button className="button secondary" type="button" onClick={() => setVersion(value => value + 1)}>{c.refresh}</button></>}
        {unavailable && <p role="alert">{c.OUT_OF_STOCK}</p>}
        <div className="checkout-actions">
          {step > 1 && <button className="button ghost" type="button" onClick={() => goTo((step - 1) as 1 | 2)}>← {d.back}</button>}
          {step === 1 && <Link className="button ghost" href="/products">← {c.back}</Link>}
          {step < 3 && <button className="button" type="submit" disabled={!preview || unavailable || (!canOrder && step === 1 && !signedIn)}>{step === 1 ? d.toDelivery : d.toPayment}</button>}
        </div>
      </aside>
    </form>
  </div>;
}
