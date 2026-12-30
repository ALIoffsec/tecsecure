import { prisma } from "@/lib/prisma";
import { isPreviewMode } from "@/lib/preview-mode";
import { pageMetadata } from "@/lib/structured-data";
import { ServiceCatalog } from "@/components/service-catalog";
import { catalogMedia } from "@/lib/catalog-media";
import { coverMedia } from "@/lib/catalog-utils";

export const dynamic = "force-dynamic";

export const metadata = pageMetadata({
  path: "/services",
  title: "IT va xavfsizlik xizmatlari: videokuzatuv, tarmoq, audit",
  description: "Toshkentda videokuzatuv o‘rnatish, ofis tarmog‘i va Wi-Fi, kiberxavfsizlik auditi va oylik IT yordam. Obyektni ko‘rib, ishni loyihalab bajaramiz."
});

export default async function ServicesPage() {
  // One query; nothing personal is rendered here (the page is cached for guests): cart and offer live in the browser.
  const services = isPreviewMode ? [] : await prisma.service.findMany({ where: { status: "PUBLISHED", availability: true }, include: { category: { select: { slug: true, name: true } } }, orderBy: [{ sortOrder: "asc" }, { createdAt: "desc" }] });
  const media = await catalogMedia([...services]);
  const cards = services.map((service) => {
    const cover = coverMedia(media(service.media));
    return {
      id: service.id, slug: service.slug, name: service.name, description: service.description, translations: service.translations,
      icon: service.icon, pricingType: service.pricingType, startingPriceMinor: service.startingPriceMinor, seoPath: service.seoPath,
      imageId: cover?.mimeType.startsWith("image/") ? cover.id : null, category: service.category
    };
  });
  return <div className="container page-shell services-page">
    <ServiceCatalog services={cards} />
  </div>;
}
