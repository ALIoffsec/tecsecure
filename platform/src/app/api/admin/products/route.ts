import { Prisma } from "@prisma/client";
import { isResponse, requireModuleApi } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { REVIEW_FILTERS, matchesReviewFilter, type ReviewFilter } from "@/lib/product-review";
import { loadProductReviews } from "@/lib/product-review-server";
import { isStockStatus } from "@/lib/product-stock";

export const runtime = "nodejs";

const PAGE_SIZE = 50;

/** One page of the catalog for staff, filtered on the server so its size never limits what can be edited. */
export async function GET(request: Request) {
  const actor = await requireModuleApi("PRODUCTS");
  if (isResponse(actor)) return actor;
  const params = new URL(request.url).searchParams;
  const needle = (params.get("q") ?? "").trim().slice(0, 120);
  const status = params.get("status");
  const categoryId = params.get("categoryId");
  const stock = params.get("stock");
  const page = Math.max(1, Number.parseInt(params.get("page") ?? "1", 10) || 1);
  const reviews = await loadProductReviews();
  const reviewFilter = params.get("review");
  const reviewIds = reviewFilter && (REVIEW_FILTERS as readonly string[]).includes(reviewFilter)
    ? Object.entries(reviews).filter(([, review]) => matchesReviewFilter(review, reviewFilter as ReviewFilter)).map(([id]) => id)
    : null;

  const where: Prisma.ProductWhereInput = {
    status: status === "PUBLISHED" || status === "DRAFT" || status === "ARCHIVED" ? status : { not: "ARCHIVED" },
    ...(categoryId ? { categoryId } : {}),
    ...(isStockStatus(stock) ? { stockStatus: stock } : {}),
    ...(reviewIds ? { id: { in: reviewIds } } : {}),
    ...(needle ? { OR: (["name", "brand", "model", "sku"] as const).map((field) => ({ [field]: { contains: needle, mode: "insensitive" as const } })) } : {}),
    ...(params.get("attention") === "1" ? {
      AND: [{
        OR: [
          { priceMinor: null },
          { categoryId: null },
          { media: { equals: Prisma.DbNull } },
          { media: { equals: [] } },
          { specifications: { equals: Prisma.DbNull } },
          { specifications: { equals: Prisma.JsonNull } },
          { specifications: { equals: {} } }
        ]
      }]
    } : {})
  };
  // "Select everything the filter finds": only the ids, without shop listings (their seller keeps the stock).
  if (params.get("ids") === "1") {
    const rows = await prisma.product.findMany({ where: { ...where, shopId: null }, select: { id: true }, take: 5000 });
    return Response.json({ ids: rows.map((row) => row.id) }, { headers: { "Cache-Control": "private, no-store" } });
  }
  const [products, total] = await Promise.all([
    prisma.product.findMany({
      where,
      include: { category: { select: { name: true, slug: true } }, shop: { select: { name: true, slug: true } } },
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      skip: (page - 1) * PAGE_SIZE,
      take: PAGE_SIZE
    }),
    prisma.product.count({ where })
  ]);
  // Staff-only review marks ride along with each product; they are never stored on the product row.
  return Response.json({ products: products.map((product) => ({ ...product, review: reviews[product.id] ?? null })), total, page, pageSize: PAGE_SIZE }, { headers: { "Cache-Control": "private, no-store" } });
}
