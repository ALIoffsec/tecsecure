import type { StaticPicture } from "./theme-picture-files";

/**
 * Pictures for the tiles a site theme shows on the home page. Photos come from the shop's own products; services
 * that no product can stand for (an audit, a database) get a drawing. A picture staff upload to a service wins over both.
 */
export type PictureProduct = { name: string; imageId: string; /** The same for two uploads of one picture. */ file?: string; category: { name: string; slug: string } | null };
export type ShopTile = { slug: string; name: string; imageId: string };
export type ServicePhoto = "camera" | "router" | "switch" | "terminal" | "cabinet";
export type ServiceDrawing = "laptop" | "shield" | "database" | "document" | "meeting" | "chart" | "support" | "printer";
export type ThemePictures = { hero?: string; categories: ShopTile[]; services: Partial<Record<ServicePhoto, string>> };

const photos: Record<ServicePhoto, RegExp> = {
  camera: /^(ip|ptz|wi-?fi)?\s*kamera|\bkamera\b|камера|camera/i,
  router: /router|marshrutizator/i,
  switch: /kommutator|switch/i,
  terminal: /terminal|face\s?id|yuz/i,
  cabinet: /shkaf|шкаф|cabinet/i
};

const fileOf = (product: Pick<PictureProduct, "imageId" | "file">) => product.file ?? product.imageId;
/** "PTZ kamera", "Biometrik terminal": products named alike look alike, so tiles prefer a kind not shown yet. */
const kindOf = (product: PictureProduct) => product.name.toLowerCase().split(/\s+/).slice(0, 2).join(" ");
const isCamera = (product: PictureProduct) => photos.camera.test(product.name);

/** Keeps the first item of every picture: two models can share one photo. */
export function withoutRepeats<T>(items: T[], file: (item: T) => string | undefined): T[] {
  const seen = new Set<string>();
  return items.filter(item => { const key = file(item); if (!key) return true; if (seen.has(key)) return false; seen.add(key); return true; });
}

/**
 * No picture appears twice on the home page. `shown` holds the files other blocks already use (the product row, covers
 * staff gave to services); then the first screen, the services and the categories each take one that is still free.
 * `products` arrive dearest first: the main device of a category rather than one of its small parts.
 */
export function themePictures(products: PictureProduct[], shown: string[] = [], heroCategory?: string): ThemePictures {
  const files = new Set(shown), kinds = new Set<string>();
  const free = (fits: (product: PictureProduct) => boolean) => products.filter(product => !files.has(fileOf(product)) && fits(product));
  const take = (product: PictureProduct | undefined) => {
    if (!product) return undefined;
    files.add(fileOf(product)); kinds.add(kindOf(product));
    return product.imageId;
  };
  const hero = take(free(product => !isCamera(product) && product.category?.slug === heroCategory)[0] ?? free(product => !isCamera(product))[0]);
  const services: ThemePictures["services"] = {};
  for (const key of Object.keys(photos) as ServicePhoto[]) {
    const id = take(free(product => photos[key].test(product.name))[0] ?? free(product => photos[key].test(product.category?.name ?? ""))[0]);
    if (id) services[key] = id;
  }
  const groups = new Map<string, { slug: string; name: string; count: number }>();
  for (const { category } of products) if (category) groups.set(category.slug, { slug: category.slug, name: category.name, count: (groups.get(category.slug)?.count ?? 0) + 1 });
  const categories = [...groups.values()].sort((a, b) => b.count - a.count).flatMap(({ slug, name }) => {
    const own = free(product => product.category?.slug === slug);
    const imageId = take(own.find(product => !kinds.has(kindOf(product))) ?? own[0]);
    return imageId ? [{ slug, name, imageId }] : [];
  });
  return { hero, categories, services };
}

// The first line that fits wins, so narrow meanings stand before wide ones ("server" before "tarmoq").
const serviceKinds: [RegExp, { photo?: ServicePhoto; file?: StaticPicture; drawing: ServiceDrawing }][] = [
  [/videokonferens|видеоконфер|conferenc/i, { drawing: "meeting" }],
  [/videokuzatuv|kamera|видеонабл|cctv|camera/i, { photo: "camera", drawing: "laptop" }],
  [/kiberxavf|кибербез|cyber|pentest/i, { drawing: "shield" }],
  [/telefon|телефон|voip/i, { file: "phone", drawing: "support" }],
  [/kirish|доступ|access control/i, { photo: "terminal", drawing: "shield" }],
  [/printer|ofis texnika|принтер/i, { drawing: "printer" }],
  [/oracle|mysql|baza|база|database/i, { drawing: "database" }],
  [/topshiriq|hujjat|loyiha|документ|проект|document/i, { drawing: "document" }],
  [/audit|аудит/i, { drawing: "chart" }],
  [/oylik|yordam|поддержк|support/i, { drawing: "support" }],
  [/uskunalarini o.rnatish|server.*o.rnatish|установка/i, { photo: "cabinet", drawing: "laptop" }],
  [/server|сервер/i, { drawing: "laptop" }],
  [/ofis tarmo|офисн/i, { photo: "router", drawing: "laptop" }],
  [/tarmo|lan\b|wi-?fi|сет|network/i, { photo: "switch", drawing: "laptop" }]
];

export function servicePicture(service: { name: string; imageId: string | null }, pictures: ThemePictures): { imageId: string } | { file: StaticPicture } | { drawing: ServiceDrawing } {
  if (service.imageId) return { imageId: service.imageId };
  const kind: (typeof serviceKinds)[number][1] = serviceKinds.find(([pattern]) => pattern.test(service.name))?.[1] ?? { drawing: "laptop" };
  if (kind.file) return { file: kind.file };
  const imageId = kind.photo ? pictures.services[kind.photo] : undefined;
  return imageId ? { imageId } : { drawing: kind.drawing };
}
