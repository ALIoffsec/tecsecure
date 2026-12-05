-- First-purchase promo (spec 2026-12-07). ADD only. Settings live in SiteSetting "firstPurchasePromo"; until staff
-- save them the code defaults apply (YANGI20, 20%, at most 200 000 so'm, on for products, services and learning).

ALTER TABLE "Order" ADD COLUMN IF NOT EXISTS "discountMinor" DOUBLE PRECISION;
ALTER TABLE "Order" ADD COLUMN IF NOT EXISTS "promoCode" TEXT;

ALTER TABLE "LearningPurchase" ADD COLUMN IF NOT EXISTS "discountTec" INTEGER NOT NULL DEFAULT 0;
ALTER TABLE "LearningPurchase" ADD COLUMN IF NOT EXISTS "promoCode" TEXT;

CREATE TABLE IF NOT EXISTS "PromoRedemption" (
  "id" TEXT NOT NULL,
  "userId" TEXT NOT NULL,
  "phone" TEXT NOT NULL,
  "code" TEXT NOT NULL,
  "scope" TEXT NOT NULL,
  "orderRef" TEXT NOT NULL,
  "amountMinor" INTEGER NOT NULL,
  "releasedAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "PromoRedemption_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX IF NOT EXISTS "PromoRedemption_orderRef_key" ON "PromoRedemption"("orderRef");
CREATE INDEX IF NOT EXISTS "PromoRedemption_userId_releasedAt_idx" ON "PromoRedemption"("userId", "releasedAt");
CREATE INDEX IF NOT EXISTS "PromoRedemption_phone_releasedAt_idx" ON "PromoRedemption"("phone", "releasedAt");
DO $$ BEGIN
  ALTER TABLE "PromoRedemption" ADD CONSTRAINT "PromoRedemption_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
