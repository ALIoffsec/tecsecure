import { prisma } from "@/lib/prisma";
import { regionCodes, regionNames, deliveryTime, parseTariffs, tariffsConfigured, type DeliveryTariffs } from "@/lib/delivery";
import { TARIFFS_KEY } from "@/lib/delivery-server";
import { formatMinor } from "@/lib/format";
import { getPublishedLearningDocuments } from "@/lib/learning-content";
import { learningSubscriptionPlans } from "@/lib/learning-subscriptions";
import { paymeConfigured } from "@/lib/payme";
import { parsePromoSettings, PROMO_SETTING_KEY } from "@/lib/promo-rules";
import { siteContact } from "@/lib/site-contact-server";
import { AI_KNOWLEDGE_KEY } from "@/lib/ai-rules";

function deliveryLines(tariffs: DeliveryTariffs): string {
  if (!tariffsConfigured(tariffs)) return "The delivery price and time are agreed by phone after the order.";
  const sum = (value: number) => formatMinor(value * 100, "UZS");
  const rows = regionCodes.flatMap(code => {
    const row = tariffs.regions[code];
    const ways = [
      row?.express != null ? `city courier ${sum(row.express)}, ${deliveryTime(row.expressDays, "uz")}` : "",
      row?.courier != null ? `courier or post ${sum(row.courier)}, ${deliveryTime(row.courierDays, "uz")}` : ""
    ].filter(Boolean);
    return ways.length ? [`- ${regionNames.uz[code]}: ${ways.join("; ")}`] : [];
  });
  return [
    ...rows, "Other regions: agreed by phone.",
    tariffs.pickup.enabled ? `Customers may collect the order themselves${tariffs.pickup.address ? `: ${tariffs.pickup.address}` : ""}.` : "",
    tariffs.freeFrom !== null ? `Delivery is free (bepul, бесплатно) for orders from ${sum(tariffs.freeFrom)}.` : ""
  ].filter(Boolean).join("\n");
}

/** The notes the owner wrote for the helper: terms nothing else on the site states. */
export async function loadAiKnowledge(): Promise<string> {
  return (await prisma.siteSetting.findUnique({ where: { key: AI_KNOWLEDGE_KEY }, select: { value: true } }))?.value.trim() ?? "";
}

/**
 * How the company works, read from the same settings the site itself uses, so the helper and the pages never
 * disagree. What is not set up is described as agreed with staff, never guessed.
 */
export async function companyKnowledge(locale: "uz" | "ru" | "en"): Promise<string> {
  const [contact, rows, own, paths] = await Promise.all([
    siteContact(),
    prisma.siteSetting.findMany({ where: { key: { in: ["address", "email", "paymentCardNumber", TARIFFS_KEY, PROMO_SETTING_KEY] } }, select: { key: true, value: true } }),
    loadAiKnowledge(),
    getPublishedLearningDocuments("path").catch(() => [])
  ]);
  const value = (key: string) => rows.find(row => row.key === key)?.value?.trim() ?? "";
  const promo = parsePromoSettings(value(PROMO_SETTING_KEY));
  const scopes = [promo.scopes.PRODUCT && "products", promo.scopes.SERVICE && "services", promo.scopes.LEARNING && "courses"].filter(Boolean).join(", ");
  const payment = ["cash on delivery", "card to the courier through a terminal (Uzcard, Humo, Visa)", value("paymentCardNumber") && "transfer to the company card with a photo of the receipt", "the Tecsecure wallet in the profile", paymeConfigured() && "online through Payme"].filter(Boolean).join("; ");
  return [
    own && `NOTES FROM THE OWNER (these win over everything below)\n${own}`,
    `COMPANY\nPhone: ${contact.phone}. Telegram: @${contact.telegram}.${value("email") ? ` E-mail: ${value("email")}.` : ""}${value("address") ? ` Address: ${value("address")}.` : ""} Website: tecsecure.uz.`,
    `BUYING A PRODUCT\nOpen the product page, add it to the cart, choose region and payment, confirm. An account is needed to order. Orders are followed in the profile, section "Buyurtmalarim". Products without a price: staff name the price.\nPayment for products: ${payment}.`,
    `DELIVERY\n${deliveryLines(parseTariffs(value(TARIFFS_KEY)))}`,
    `SERVICES\nOrder on the "Xizmatlar" page: add services to the cart or call a specialist, choose a convenient time. A specialist looks at the place first; the final price is agreed before the work starts.`,
    promo.enabled && scopes ? `FIRST PURCHASE DISCOUNT (chegirma, скидка)\nCode ${promo.code}: ${promo.percent}% off the first purchase, at most ${formatMinor(promo.maxMinor, "UZS")}, for ${scopes}. Needs an account with a confirmed phone number. There is no other discount to offer.` : "",
    `LEARNING ("Ta’lim" page)\nOnline IT and security lessons, practice labs and exams with a certificate. Monthly plans: ${learningSubscriptionPlans.map(plan => `${plan.name} ${formatMinor(plan.priceMinor, "UZS")} for ${plan.durationDays} days`).join("; ")}.${paths.length ? ` Learning paths: ${paths.slice(0, 20).map(path => path.title[locale]).join(", ")}.` : ""} A job is not guaranteed.`,
    "WARRANTY AND RETURNS\nUnless the owner's notes say otherwise, the terms are written in the offer or contract for each order, and staff confirm them."
  ].filter(Boolean).join("\n\n");
}
