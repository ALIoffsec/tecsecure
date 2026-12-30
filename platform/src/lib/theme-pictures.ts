/**
 * Pictures for the tiles a site theme shows on the home page. Photos come from the shop's own products; services
 * that no product can stand for (an audit, a database) get a drawing. A picture staff upload to a service wins over both.
 */
export type PictureProduct = { name: string; imageId: string; category: { name: string; slug: string } | null };
export type ShopTile = { slug: string; name: string; imageId: string };
export type ServicePhoto = "camera" | "router" | "switch" | "terminal" | "cabinet";
export type ServiceDrawing = "laptop" | "shield" | "database" | "document" | "meeting" | "chart" | "support" | "phone" | "printer";
export type ThemePictures = { categories: ShopTile[]; services: Partial<Record<ServicePhoto, string>> };

const photos: Record<ServicePhoto, RegExp> = {
  camera: /^(ip|ptz|wi-?fi)?\s*kamera|\bkamera\b|камера|camera/i,
  router: /router|marshrutizator/i,
  switch: /kommutator|switch/i,
  terminal: /terminal|face\s?id|yuz/i,
  cabinet: /shkaf|шкаф|cabinet/i
};

/** `products` arrive dearest first: the main device of a category rather than one of its small parts. */
export function themePictures(products: PictureProduct[]): ThemePictures {
  const tiles = new Map<string, ShopTile & { count: number }>();
  for (const { category, imageId } of products) {
    if (!category) continue;
    const tile = tiles.get(category.slug);
    if (tile) tile.count += 1;
    else tiles.set(category.slug, { slug: category.slug, name: category.name, imageId, count: 1 });
  }
  const services: ThemePictures["services"] = {};
  for (const key of Object.keys(photos) as ServicePhoto[]) {
    const match = products.find(product => photos[key].test(product.name)) ?? products.find(product => photos[key].test(product.category?.name ?? ""));
    if (match) services[key] = match.imageId;
  }
  return { categories: [...tiles.values()].sort((a, b) => b.count - a.count).map(({ slug, name, imageId }) => ({ slug, name, imageId })), services };
}

// The first line that fits wins, so narrow meanings stand before wide ones ("server" before "tarmoq").
const kinds: [RegExp, { photo?: ServicePhoto; drawing: ServiceDrawing }][] = [
  [/videokonferens|видеоконфер|conferenc/i, { drawing: "meeting" }],
  [/videokuzatuv|kamera|видеонабл|cctv|camera/i, { photo: "camera", drawing: "laptop" }],
  [/kiberxavf|кибербез|cyber|pentest/i, { drawing: "shield" }],
  [/telefon|телефон|voip/i, { drawing: "phone" }],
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

export function servicePicture(service: { name: string; imageId: string | null }, pictures: ThemePictures): { imageId: string } | { drawing: ServiceDrawing } {
  if (service.imageId) return { imageId: service.imageId };
  const kind = kinds.find(([pattern]) => pattern.test(service.name))?.[1] ?? { drawing: "laptop" as const };
  const imageId = "photo" in kind && kind.photo ? pictures.services[kind.photo] : undefined;
  return imageId ? { imageId } : { drawing: kind.drawing };
}
