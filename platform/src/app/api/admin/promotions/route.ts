import { revalidatePath } from "next/cache";
import { z } from "zod";
import { isResponse, requireModuleApi } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { endExpiredPromotions } from "@/lib/product-top-server";

export const runtime = "nodejs";

/** Live placements (paid and pinned) and, with ?q=, products on sale to pin. */
export async function GET(request: Request) {
  const actor = await requireModuleApi("PRODUCTS");
  if (isResponse(actor)) return actor;
  await endExpiredPromotions();
  const q = new URL(request.url).searchParams.get("q")?.trim().slice(0, 80) ?? "";
  const [placements, products] = await Promise.all([
    prisma.productPromotion.findMany({
      where: { status: "ACTIVE" }, orderBy: [{ kind: "asc" }, { rank: "asc" }, { startsAt: "asc" }], take: 200,
      select: { id: true, kind: true, rank: true, startsAt: true, endsAt: true, paidMinor: true, product: { select: { id: true, name: true, slug: true, shop: { select: { name: true } } } } }
    }),
    q ? prisma.product.findMany({ where: { status: "PUBLISHED", name: { contains: q, mode: "insensitive" } }, select: { id: true, name: true }, take: 20, orderBy: { name: "asc" } }) : []
  ]);
  return Response.json({ placements, products });
}

const pinSchema = z.object({ productId: z.string().min(1).max(60), rank: z.number().int().min(1).max(100), endsAt: z.string().datetime().nullable() });

/** Staff pin a product at a place in the top, optionally until a date. Pinning it again moves it. */
export async function POST(request: Request) {
  const actor = await requireModuleApi("PRODUCTS");
  if (isResponse(actor)) return actor;
  const parsed = pinSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return Response.json({ error: "Mahsulot, o‘rin va (ixtiyoriy) tugash sanasini tekshiring." }, { status: 400 });
  const endsAt = parsed.data.endsAt ? new Date(parsed.data.endsAt) : null;
  if (endsAt && endsAt <= new Date()) return Response.json({ error: "Tugash sanasi kelajakda bo‘lsin." }, { status: 400 });
  const product = await prisma.product.findFirst({ where: { id: parsed.data.productId, status: "PUBLISHED" }, select: { id: true } });
  if (!product) return Response.json({ error: "Faqat sotuvdagi mahsulotni topga chiqarish mumkin." }, { status: 409 });
  await prisma.$transaction(async tx => {
    // One pin per product: an earlier one is replaced.
    await tx.productPromotion.updateMany({ where: { productId: product.id, kind: "PINNED", status: "ACTIVE" }, data: { status: "CANCELLED", cancelledAt: new Date(), cancelledById: actor.id } });
    const pin = await tx.productPromotion.create({ data: { productId: product.id, kind: "PINNED", rank: parsed.data.rank, endsAt, createdById: actor.id } });
    await tx.auditLog.create({ data: { actorId: actor.id, action: "PRODUCT_PINNED", entity: "ProductPromotion", entityId: pin.id, metadata: { productId: product.id, rank: parsed.data.rank, endsAt: endsAt?.toISOString() ?? null } } });
  });
  revalidatePath("/");
  return Response.json({ ok: true }, { status: 201 });
}
