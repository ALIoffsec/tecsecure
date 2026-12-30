import { HomeContent } from "@/components/home-content";
import { prisma } from "@/lib/prisma";
import { isPreviewMode } from "@/lib/preview-mode";
import { HOME_FACTS_KEY, parseHomeFacts } from "@/lib/home-facts";
import { PARTNER_BRANDS_KEY, parsePartnerBrands } from "@/lib/partner-brands";
import { loadProductCards } from "@/lib/product-listing";
import { pickShowcase } from "@/lib/home-showcase";
import { HOME_LAYOUT_KEY, parseHomeLayout } from "@/lib/home-layout";
import { topOrder } from "@/lib/product-top-server";
import { defaultContact } from "@/lib/site-contact";
import { siteOrigin } from "@/lib/site-origin";
import { jsonLd, pageMetadata, siteGraph, socialUrl, splitPhones } from "@/lib/structured-data";
import { catalogMedia } from "@/lib/catalog-media";
import { coverMedia } from "@/lib/catalog-utils";
import { mainServices } from "@/lib/home-facts";
import { homeServices } from "@/lib/service-catalog";
import { mediaIds } from "@/lib/catalog-utils";
import { themePictures } from "@/lib/theme-pictures";
import { SITE_THEME_KEY, parseSiteTheme } from "@/lib/site-theme";

export const dynamic = "force-dynamic";

export const metadata = pageMetadata({
  path: "/",
  title: "Toshkentda videokuzatuv, tarmoq va kiberxavfsizlik | Tecsecure",
  description: "Tecsecure Toshkentda IP videokuzatuv o‘rnatadi, ofis tarmog‘i va Wi-Fi quradi, kiberxavfsizlik auditini o‘tkazadi. Uskunalar do‘koni va amaliy IT kurslari.",
  absoluteTitle: true
});

export default async function HomePage() {
  if (isPreviewMode) return <HomeContent contact={{}} work={[]} products={[]} facts={parseHomeFacts(null)} brands={parsePartnerBrands(null)} layout={parseHomeLayout(null)} />;
  const [settings, work, candidates, factsRecord, brandsRecord, layoutRecord, themeRecord, pictured, serviceRows] = await Promise.all([
    prisma.siteSetting.findMany({ where: { key: { in: ["phone", "email", "telegram", "instagram"] } } }),
    prisma.portfolioPost.findMany({ where: { published: true }, orderBy: { updatedAt: "desc" }, take: 6 }),
    prisma.product.findMany({
      where: { status: "PUBLISHED", priceMinor: { not: null } },
      select: { id: true, name: true, category: { select: { name: true, slug: true } } },
      orderBy: { createdAt: "desc" }, take: 300
    }),
    prisma.siteSetting.findUnique({ where: { key: HOME_FACTS_KEY }, select: { value: true } }),
    prisma.siteSetting.findUnique({ where: { key: PARTNER_BRANDS_KEY }, select: { value: true } }),
    prisma.siteSetting.findUnique({ where: { key: HOME_LAYOUT_KEY }, select: { value: true } }),
    prisma.siteSetting.findUnique({ where: { key: SITE_THEME_KEY }, select: { value: true } }),
    prisma.product.findMany({
      where: { status: "PUBLISHED", priceMinor: { not: null } }, select: { name: true, media: true, category: { select: { name: true, slug: true } } },
      orderBy: [{ currency: "asc" }, { priceMinor: "desc" }], take: 1000
    }),
    prisma.service.findMany({ where: { status: "PUBLISHED", availability: true }, orderBy: [{ sortOrder: "asc" }, { createdAt: "desc" }], take: 16 })
  ]);
  const layout = parseHomeLayout(layoutRecord?.value);
  // The shop block: the products staff chose (still on sale, in their order), otherwise picked automatically.
  const onSale = new Set(candidates.map(product => product.id));
  const chosen = layout.shop.mode === "manual" ? layout.shop.products.filter(id => onSale.has(id)).slice(0, 8) : [];
  // Automatic: the top products (paid, pinned, then ranked); with none ranked, one per category as before.
  const top = chosen.length ? [] : (await topOrder(onSale)).slice(0, 8).map(item => item.id);
  const picked = chosen.length ? chosen : top.length ? top : pickShowcase(candidates, 8).map(product => product.id);
  const cards = picked.length ? await loadProductCards({ id: { in: picked } }, "new", 0, picked.length) : [];
  // The small service cards: database services in admin order, without main services switched off in Site blocks.
  const shownServices = homeServices(serviceRows, Object.fromEntries(mainServices.uz.map(service => [service.id, service.href])), layout.services);
  const serviceMedia = await catalogMedia(shownServices);
  const serviceCards = shownServices.map(service => {
    const cover = coverMedia(serviceMedia(service.media));
    return {
      id: service.id, slug: service.slug, name: service.name, description: service.description, translations: service.translations, icon: service.icon,
      pricingType: service.pricingType, startingPriceMinor: service.startingPriceMinor, seoPath: service.seoPath,
      imageId: cover?.mimeType.startsWith("image/") ? cover.id : null, category: null
    };
  });
  // Tiles of a site theme: only the photos that end up on the page are looked up.
  const tiles = themePictures(pictured.flatMap(({ media, ...product }) => { const imageId = mediaIds(media)[0]; return imageId ? [{ ...product, imageId }] : []; }));
  const tileIds = [...tiles.categories.map(item => item.imageId), ...Object.values(tiles.services)];
  const images = new Set((tileIds.length ? await prisma.mediaAsset.findMany({ where: { id: { in: tileIds }, mimeType: { startsWith: "image/" } }, select: { id: true } }) : []).map(item => item.id));
  const pictures = { categories: tiles.categories.filter(item => images.has(item.imageId)), services: Object.fromEntries(Object.entries(tiles.services).filter(([, id]) => images.has(id))) };
  const contact: Record<string, string> = Object.fromEntries(settings.map(({ key, value }) => [key, value]));
  // Who we are for search engines: the numbers, mailbox and profiles saved in admin (the phone falls back
  // to the one the service pages already show).
  const graph = siteGraph({
    origin: siteOrigin(),
    phones: splitPhones(contact.phone || defaultContact.phone),
    email: contact.email?.trim() || null,
    sameAs: [socialUrl("instagram", contact.instagram), socialUrl("telegram", contact.telegram)].filter((url): url is string => Boolean(url))
  });
  return <>
    <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd(graph) }} />
    <HomeContent
      contact={contact}
      work={work}
      products={picked.flatMap(id => cards.filter(card => card.id === id))}
      facts={parseHomeFacts(factsRecord?.value)}
      brands={parsePartnerBrands(brandsRecord?.value)}
      layout={layout}
      themed={parseSiteTheme(themeRecord?.value) !== null}
      pictures={pictures}
      services={serviceCards} />
  </>;
}
