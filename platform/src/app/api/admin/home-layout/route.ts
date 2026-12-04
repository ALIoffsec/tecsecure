import { revalidatePath } from "next/cache";
import { isResponse, requireModuleApi } from "@/lib/auth";
import { HOME_LAYOUT_KEY, homeLayoutSchema, normalizeHomeLayout, parseHomeLayout } from "@/lib/home-layout";
import { prisma } from "@/lib/prisma";

export const runtime = "nodejs";

/** The home page's block layout, for the editor. */
export async function GET() {
  const actor = await requireModuleApi("CONTENT");
  if (isResponse(actor)) return actor;
  const [record, products] = await Promise.all([
    prisma.siteSetting.findUnique({ where: { key: HOME_LAYOUT_KEY }, select: { value: true } }),
    // Products the shop block may list: on sale and priced, as on the home page itself.
    prisma.product.findMany({ where: { status: "PUBLISHED", priceMinor: { not: null } }, select: { id: true, name: true }, orderBy: { createdAt: "desc" }, take: 300 })
  ]);
  return Response.json({ layout: parseHomeLayout(record?.value), products });
}

/**
 * Saves the layout. The footer line is a site text in three languages, so it is written as the
 * footer's own text override (an empty field brings back the built-in text). The home page is
 * rebuilt at once.
 */
export async function PUT(request: Request) {
  const actor = await requireModuleApi("CONTENT");
  if (isResponse(actor)) return actor;
  const parsed = homeLayoutSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return Response.json({ error: "Bloklar ma’lumoti noto‘g‘ri: matnlar 300 belgidan oshmasin." }, { status: 400 });
  const layout = normalizeHomeLayout(parsed.data);
  const value = JSON.stringify(layout);
  await prisma.$transaction([
    prisma.siteSetting.upsert({ where: { key: HOME_LAYOUT_KEY }, create: { key: HOME_LAYOUT_KEY, value }, update: { value } }),
    ...(["uz", "ru", "en"] as const).map(locale => {
      const text = layout.footer.tagline[locale];
      return text
        ? prisma.contentOverride.upsert({ where: { locale_key: { locale, key: "footerTagline" } }, create: { locale, key: "footerTagline", value: text }, update: { value: text } })
        : prisma.contentOverride.deleteMany({ where: { locale, key: "footerTagline" } });
    }),
    prisma.auditLog.create({ data: { actorId: actor.id, action: "HOME_LAYOUT_UPDATED", entity: "SiteSetting", metadata: { blocks: layout.blocks.map(block => `${block.id}:${block.enabled ? "on" : "off"}`), footerEffect: layout.footerEffect } } })
  ]);
  revalidatePath("/");
  return Response.json({ layout });
}
