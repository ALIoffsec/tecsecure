import { catalogMedia } from "@/lib/catalog-media";
import { coverMedia, mediaIds } from "@/lib/catalog-utils";
import { certificatePicture } from "@/lib/certificate-art";
import type { ChatCard, ChatCardPicture } from "@/lib/chat-cards";
import { mainServices } from "@/lib/home-facts";
import { getPublishedLearningDocument } from "@/lib/learning-content";
import type { Locale } from "@/lib/messages";
import { prisma } from "@/lib/prisma";
import { productVariants } from "@/lib/product-i18n";
import { loadRoleCertification } from "@/lib/role-certifications-server";
import { serviceDetailsHref, serviceText, shortDescription } from "@/lib/service-catalog";
import { staticPictures } from "@/lib/theme-picture-files";
import { servicePicture, themePictures, type ThemePictures } from "@/lib/theme-pictures";

const ruPaths = Object.fromEntries(mainServices.uz.map((service, index) => [service.href, mainServices.ru[index]?.href ?? service.href]));
const uzPaths = Object.fromEntries(Object.entries(ruPaths).map(([uz, ru]) => [ru, uz]));
const card = (fields: Pick<ChatCard, "path" | "title" | "picture"> & Partial<ChatCard>): ChatCard => ({ href: fields.path, note: "", priceMinor: null, currency: null, from: false, ...fields });
const coverId = async (record: { media: unknown }) => {
  const cover = coverMedia((await catalogMedia([record]))(record.media));
  return cover?.mimeType.startsWith("image/") ? cover.id : null;
};

const PICTURES_MS = 10 * 60_000;
let shopPictures: { at: number; value: Promise<ThemePictures> } | null = null;
/** Product photos that stand for a service without a picture of its own, chosen as on the home page. */
function servicePhotos(): Promise<ThemePictures> {
  if (shopPictures && Date.now() - shopPictures.at < PICTURES_MS) return shopPictures.value;
  const value = (async () => {
    const products = await prisma.product.findMany({ where: { status: "PUBLISHED", priceMinor: { not: null } }, select: { name: true, media: true, category: { select: { name: true, slug: true } } }, orderBy: [{ currency: "asc" }, { priceMinor: "desc" }], take: 1000 });
    const pictured = products.flatMap(({ media, ...product }) => { const imageId = mediaIds(media)[0]; return imageId ? [{ ...product, imageId }] : []; });
    const images = new Set((await prisma.mediaAsset.findMany({ where: { id: { in: pictured.map(product => product.imageId) }, mimeType: { startsWith: "image/" } }, select: { id: true } })).map(item => item.id));
    return themePictures(pictured.filter(product => images.has(product.imageId)));
  })();
  shopPictures = { at: Date.now(), value };
  value.catch(() => { shopPictures = null; });
  return value;
}

async function serviceCard(path: string, locale: Locale): Promise<ChatCard | null> {
  const slug = path.startsWith("/services/") ? path.slice("/services/".length) : null;
  const service = await prisma.service.findFirst({ where: { status: "PUBLISHED", availability: true, ...(slug ? { slug } : { seoPath: uzPaths[path] ?? path }) } });
  if (!service) return null;
  const own = serviceText(service, locale);
  const picture = servicePicture({ name: service.name, imageId: await coverId(service) }, await servicePhotos().catch(() => ({ categories: [], services: {} })));
  return card({
    path, href: serviceDetailsHref(service, ruPaths, locale), title: own.name, note: shortDescription(own.description, 80),
    priceMinor: service.startingPriceMinor, currency: service.currency, from: true,
    picture: "file" in picture ? { src: staticPictures[picture.file].src } : picture
  });
}

async function learningCard(path: string, locale: Locale): Promise<ChatCard | null> {
  const [, , kind, slug] = path.split("/");
  const icon: ChatCardPicture = { icon: kind === "labs" ? "toolbox" : "clipboard" };
  if (kind === "certifications") {
    const cert = await loadRoleCertification(slug);
    const src = cert ? certificatePicture(cert.art.emblem) : null;
    return cert ? card({ path, title: cert.title[locale], picture: src ? { src } : icon }) : null;
  }
  if (kind === "modules") {
    const found = await getPublishedLearningDocument("module", slug);
    return found ? card({ path, title: found.title[locale], note: shortDescription(found.summary[locale], 80), picture: { art: { kind: "module", slug, category: found.category } } }) : null;
  }
  if (kind === "paths") {
    const found = await getPublishedLearningDocument("path", slug);
    if (!found) return null;
    const first = found.modules[0] ? await getPublishedLearningDocument("module", found.modules[0]) : undefined;
    return card({ path, title: found.title[locale], note: shortDescription(found.summary[locale], 80), picture: { art: { kind: "path", slug, category: first?.category ?? "networking" } } });
  }
  const found = kind === "labs" ? await getPublishedLearningDocument("lab", slug) : await getPublishedLearningDocument("exam", slug);
  return found ? card({ path, title: typeof found.title === "string" ? found.title : found.title[locale], picture: icon }) : null;
}

/** What a card in the chat shows for one page of the site; null when nothing is published there. */
export async function chatCard(path: string, locale: Locale): Promise<ChatCard | null> {
  if (path.startsWith("/learning/")) return learningCard(path, locale);
  const slug = path.split("/").pop() ?? "";
  if (path.startsWith("/products/")) {
    const product = await prisma.product.findFirst({ where: { slug, status: "PUBLISHED" } });
    if (!product) return null;
    const imageId = await coverId(product);
    return card({ path, title: productVariants(product)[locale].name, priceMinor: product.priceMinor, currency: product.currency, picture: imageId ? { imageId } : { icon: "toolbox" } });
  }
  if (path.startsWith("/news/")) {
    const article = await prisma.newsArticle.findFirst({ where: { slug, status: "PUBLISHED" }, select: { title: true, excerpt: true, media: true } });
    if (!article) return null;
    const imageId = await coverId(article);
    return card({ path, title: article.title, note: shortDescription(article.excerpt, 80), picture: imageId ? { imageId } : { icon: "clipboard" } });
  }
  return serviceCard(path, locale);
}
