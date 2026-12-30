import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { PRODUCT_REVIEW_KEY, parseReviewMap, type ProductReviewMap } from "@/lib/product-review";

export async function loadProductReviews(): Promise<ProductReviewMap> {
  const row = await prisma.siteSetting.findUnique({ where: { key: PRODUCT_REVIEW_KEY } });
  return parseReviewMap(row?.value);
}

/** Read-modify-write under a transaction lock, so two staff clicks never drop each other's change. */
export async function updateProductReviews(change: (map: ProductReviewMap, tx: Prisma.TransactionClient) => ProductReviewMap | Promise<ProductReviewMap>) {
  return prisma.$transaction(async (tx) => {
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${PRODUCT_REVIEW_KEY}))`;
    const row = await tx.siteSetting.findUnique({ where: { key: PRODUCT_REVIEW_KEY } });
    const next = await change(parseReviewMap(row?.value), tx);
    const value = JSON.stringify(next);
    await tx.siteSetting.upsert({ where: { key: PRODUCT_REVIEW_KEY }, create: { key: PRODUCT_REVIEW_KEY, value }, update: { value } });
    return next;
  });
}
