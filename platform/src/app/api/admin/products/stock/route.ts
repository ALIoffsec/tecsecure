import { isResponse, requireModuleApi } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { stockUpdateSchema } from "@/lib/product-stock";

export const runtime = "nodejs";

/** Set the stock state of one or many of Tecsecure's own products. A shop's stock belongs to its seller. */
export async function PATCH(request: Request) {
  const actor = await requireModuleApi("PRODUCTS");
  if (isResponse(actor)) return actor;
  const parsed = stockUpdateSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return Response.json({ error: "Noto‘g‘ri so‘rov." }, { status: 400 });
  const { ids, stockStatus } = parsed.data;
  try {
    const changed = await prisma.$transaction(async (tx) => {
      const rows = await tx.product.findMany({
        where: { id: { in: ids }, shopId: null, stockStatus: { not: stockStatus } },
        select: { id: true, stockStatus: true }
      });
      if (rows.length === 0) return 0;
      const updated = await tx.product.updateMany({ where: { id: { in: rows.map((row) => row.id) }, shopId: null }, data: { stockStatus } });
      // The former state is kept, so a wrong bulk change can be traced and put back.
      await tx.auditLog.createMany({
        data: rows.map((row) => ({ actorId: actor.id, action: "PRODUCT_STOCK_CHANGED", entity: "Product", entityId: row.id, metadata: { from: row.stockStatus, to: stockStatus } }))
      });
      return updated.count;
    }, { timeout: 20_000 });
    return Response.json({ ok: true, changed });
  } catch (error) {
    console.error("Product stock update failed", error);
    return Response.json({ error: "Ombor holatini o‘zgartirib bo‘lmadi." }, { status: 500 });
  }
}
