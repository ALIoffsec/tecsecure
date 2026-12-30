import { z } from "zod";
import { isResponse, requireModuleApi } from "@/lib/auth";
import { markChecked, parseReview, type ProductReviewMap } from "@/lib/product-review";
import { updateProductReviews } from "@/lib/product-review-server";

export const runtime = "nodejs";

const productId = z.string().regex(/^[A-Za-z0-9_-]{1,40}$/);
const body = z.union([
  /** A person checked one product. */
  z.object({ id: productId, action: z.literal("checked") }),
  /** An import records where each product's data came from. Existing marks of other products stay. */
  z.object({ flags: z.record(productId, z.unknown()).refine((value) => Object.keys(value).length <= 3000, "Too many products") })
]);

export async function POST(request: Request) {
  const actor = await requireModuleApi("PRODUCTS");
  if (isResponse(actor)) return actor;
  const parsed = body.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return Response.json({ error: "Noto‘g‘ri so‘rov." }, { status: 400 });
  const input = parsed.data;

  try {
    if ("action" in input) {
      await updateProductReviews(async (map, tx) => {
        if (!(await tx.product.findUnique({ where: { id: input.id }, select: { id: true } }))) throw new Error("NOT_FOUND");
        await tx.auditLog.create({ data: { actorId: actor.id, action: "PRODUCT_REVIEW_CHECKED", entity: "Product", entityId: input.id } });
        return markChecked(map, input.id);
      });
      return Response.json({ ok: true });
    }

    const incoming: ProductReviewMap = {};
    for (const [id, value] of Object.entries(input.flags)) {
      const review = parseReview(value);
      if (review) incoming[id] = review;
    }
    const ids = Object.keys(incoming);
    const saved = await updateProductReviews(async (map, tx) => {
      const existing = new Set((await tx.product.findMany({ where: { id: { in: ids } }, select: { id: true } })).map((row) => row.id));
      const next = { ...map };
      // A person's check is never overwritten by an import.
      for (const id of ids) if (existing.has(id) && next[id]?.source !== "staff") next[id] = incoming[id];
      await tx.auditLog.create({ data: { actorId: actor.id, action: "PRODUCT_REVIEW_IMPORTED", entity: "Product", entityId: null, metadata: { count: ids.length } } });
      return next;
    });
    return Response.json({ ok: true, stored: Object.keys(saved).length });
  } catch (error) {
    if (error instanceof Error && error.message === "NOT_FOUND") return Response.json({ error: "Mahsulot topilmadi." }, { status: 404 });
    throw error;
  }
}
