import { LocalizedText } from "@/components/site-preferences";
import { ServicesShowcase } from "@/components/services-showcase";
import { ManagedServices } from "@/components/managed-services";
import { prisma } from "@/lib/prisma";
import { isPreviewMode } from "@/lib/preview-mode";
import { TechnicalServices } from "@/components/service-journeys";
import { ServicesGuide, ServicesTop } from "@/components/services-top";
import { HOME_FACTS_KEY, parseHomeFacts } from "@/lib/home-facts";
import { pageMetadata } from "@/lib/structured-data";
import { ServiceCartBar } from "@/components/service-cart";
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
  const [services, factsRecord] = isPreviewMode ? [[], null] as const : await Promise.all([
    prisma.service.findMany({ where: { status: "PUBLISHED", availability: true }, include: { category: { select: { slug: true, name: true } } }, orderBy: [{ sortOrder: "asc" }, { createdAt: "desc" }] }),
    prisma.siteSetting.findUnique({ where: { key: HOME_FACTS_KEY }, select: { value: true } })
  ]);
  const facts = parseHomeFacts(factsRecord?.value);
  const media = await catalogMedia([...services]);
  const cards = services.map((service) => {
    const cover = coverMedia(media(service.media));
    return {
      id: service.id, slug: service.slug, name: service.name, description: service.description, translations: service.translations,
      icon: service.icon, pricingType: service.pricingType, startingPriceMinor: service.startingPriceMinor, seoPath: service.seoPath,
      imageId: cover?.mimeType.startsWith("image/") ? cover.id : null, category: service.category
    };
  });
  return <div className="container page-shell">
    <section className="services-unified">
      <div className="services-unified-heading">
        <span className="eyebrow"><LocalizedText id="services" /></span>
        <h1 className="page-title"><LocalizedText id="servicesPageTitle" /></h1>
        <p className="page-intro"><LocalizedText id="serviceScope" /></p>
      </div>
      <ServiceCatalog services={cards} />
      <ServicesTop facts={facts} />
      <ServicesGuide facts={facts} />
      <TechnicalServices><ServicesShowcase />
      {/* Services from the database are in the catalogue above; this block keeps its own cards only. */}
      <ManagedServices services={[]} />
      </TechnicalServices>
    </section>
    <ServiceCartBar />
  </div>;
}
