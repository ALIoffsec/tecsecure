-- CreateTable
CREATE TABLE "ProductPromotion" (
    "id" TEXT NOT NULL,
    "productId" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "rank" INTEGER,
    "startsAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "endsAt" TIMESTAMP(3),
    "paidMinor" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "refundedMinor" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "shopId" TEXT,
    "status" TEXT NOT NULL DEFAULT 'ACTIVE',
    "requestKey" TEXT,
    "createdById" TEXT,
    "cancelledById" TEXT,
    "cancelledAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ProductPromotion_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "ProductPromotion_requestKey_key" ON "ProductPromotion"("requestKey");

-- CreateIndex
CREATE INDEX "ProductPromotion_status_kind_endsAt_idx" ON "ProductPromotion"("status", "kind", "endsAt");

-- CreateIndex
CREATE INDEX "ProductPromotion_productId_status_idx" ON "ProductPromotion"("productId", "status");

-- AddForeignKey
ALTER TABLE "ProductPromotion" ADD CONSTRAINT "ProductPromotion_productId_fkey" FOREIGN KEY ("productId") REFERENCES "Product"("id") ON DELETE CASCADE ON UPDATE CASCADE;

