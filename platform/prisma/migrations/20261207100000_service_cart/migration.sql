-- Services in the database and a services cart (spec 2026-12-07). ADD only, plus an idempotent seed.

-- 1. Service: order on the page, its SEO landing page, Russian and English texts.
ALTER TABLE "Service" ADD COLUMN IF NOT EXISTS "sortOrder" INTEGER NOT NULL DEFAULT 0;
ALTER TABLE "Service" ADD COLUMN IF NOT EXISTS "seoPath" TEXT;
ALTER TABLE "Service" ADD COLUMN IF NOT EXISTS "translations" JSONB;

-- 2. Service orders and their lines (each order is also a ServiceRequest).
CREATE TABLE IF NOT EXISTS "ServiceOrder" (
  "id" TEXT NOT NULL,
  "requestId" TEXT NOT NULL,
  "customerId" TEXT,
  "paymentMethod" TEXT NOT NULL,
  "paymentStatus" TEXT NOT NULL DEFAULT 'UNPAID',
  "subtotalMinor" INTEGER NOT NULL,
  "discountMinor" INTEGER NOT NULL DEFAULT 0,
  "totalMinor" INTEGER NOT NULL,
  "currency" TEXT NOT NULL DEFAULT 'UZS',
  "promoCode" TEXT,
  "address" TEXT NOT NULL,
  "latitude" DOUBLE PRECISION,
  "longitude" DOUBLE PRECISION,
  "visitDate" TEXT NOT NULL,
  "visitSlot" TEXT NOT NULL,
  "phone" TEXT NOT NULL,
  "note" TEXT,
  "termsAcceptedAt" TIMESTAMP(3) NOT NULL,
  "idempotencyKey" TEXT,
  "cancelledAt" TIMESTAMP(3),
  "paidAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "ServiceOrder_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX IF NOT EXISTS "ServiceOrder_requestId_key" ON "ServiceOrder"("requestId");
CREATE UNIQUE INDEX IF NOT EXISTS "ServiceOrder_idempotencyKey_key" ON "ServiceOrder"("idempotencyKey");
CREATE INDEX IF NOT EXISTS "ServiceOrder_customerId_createdAt_idx" ON "ServiceOrder"("customerId", "createdAt");
CREATE INDEX IF NOT EXISTS "ServiceOrder_paymentStatus_createdAt_idx" ON "ServiceOrder"("paymentStatus", "createdAt");
DO $$ BEGIN
  ALTER TABLE "ServiceOrder" ADD CONSTRAINT "ServiceOrder_requestId_fkey" FOREIGN KEY ("requestId") REFERENCES "ServiceRequest"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE "ServiceOrder" ADD CONSTRAINT "ServiceOrder_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

CREATE TABLE IF NOT EXISTS "ServiceOrderItem" (
  "id" TEXT NOT NULL,
  "orderId" TEXT NOT NULL,
  "serviceId" TEXT,
  "name" TEXT NOT NULL,
  "unitPriceMinor" INTEGER,
  "quantity" INTEGER NOT NULL,
  CONSTRAINT "ServiceOrderItem_pkey" PRIMARY KEY ("id")
);
CREATE INDEX IF NOT EXISTS "ServiceOrderItem_orderId_idx" ON "ServiceOrderItem"("orderId");
DO $$ BEGIN
  ALTER TABLE "ServiceOrderItem" ADD CONSTRAINT "ServiceOrderItem_orderId_fkey" FOREIGN KEY ("orderId") REFERENCES "ServiceOrder"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE "ServiceOrderItem" ADD CONSTRAINT "ServiceOrderItem_serviceId_fkey" FOREIGN KEY ("serviceId") REFERENCES "Service"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- 3. Seed (idempotent): the services that were in the code, now editable in admin. Prices: the owner's 100 000 so'm
--    for the specialist call; the others take the "from" price staff already typed on the home page (SiteSetting
--    homeFacts), only when it is a plain so'm amount. Otherwise (and for the audit) the price stays empty.
INSERT INTO "ServiceCategory" ("id", "name", "slug") VALUES
  ('svc-cat-call', 'Mutaxassis chaqiruvi', 'chaqiruv'),
  ('svc-cat-security', 'Videokuzatuv va xavfsizlik', 'xavfsizlik'),
  ('svc-cat-network', 'Tarmoq va IT yordam', 'tarmoq')
ON CONFLICT DO NOTHING;

INSERT INTO "Service" ("id", "categoryId", "name", "slug", "description", "icon", "pricingType", "startingPriceMinor", "currency", "availability", "status", "sortOrder", "seoPath", "translations", "createdAt", "updatedAt") VALUES
  ('svc-specialist-call', (SELECT "id" FROM "ServiceCategory" WHERE "slug" = 'chaqiruv'), 'Mutaxassis chaqirish', 'mutaxassis-chaqirish',
   'Mutaxassis obyektga keladi, vaziyatni ko‘radi va ish hajmini aytadi.', 'toolbox', 'ONE_TIME', 10000000, 'UZS', true, 'PUBLISHED', 0, NULL,
   '{"ru":{"name":"Вызов специалиста","description":"Специалист приедет на объект, осмотрит и назовёт объём работ."},"en":{"name":"Call a specialist","description":"A specialist comes to the site, looks at it and tells you the scope of work."}}'::jsonb,
   CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  ('svc-cctv', (SELECT "id" FROM "ServiceCategory" WHERE "slug" = 'xavfsizlik'), 'Videokuzatuv', 'videokuzatuv',
   'Ofis, do‘kon, ombor va uy uchun IP kameralar. Obyektni ko‘rish va kamera nuqtalari; kamera, NVR va disk hajmini hisoblash; montaj, sozlash va telefondan ko‘rish.', 'camera', 'QUOTE', (SELECT (regexp_replace("value"::jsonb #>> '{services,cctv,from}', '[^0-9]', '', 'g'))::bigint * 100 FROM "SiteSetting" WHERE "key" = 'homeFacts' AND "value" ~ '^\s*\{' AND ("value"::jsonb #>> '{services,cctv,from}') ~* '^\s*[0-9]{1,3}([  ]?[0-9]{3})*\s*(so.?m|сум|uzs)?\s*(/\s*(oy|мес\.?|month))?\s*$'), 'UZS', true, 'PUBLISHED', 10, '/xizmat/toshkentda-videokuzatuv-ornatish',
   '{"ru":{"name":"Видеонаблюдение","description":"IP-камеры для офиса, магазина, склада и дома."},"en":{"name":"Video surveillance","description":"IP cameras for offices, shops, warehouses and homes."}}'::jsonb,
   CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  ('svc-network', (SELECT "id" FROM "ServiceCategory" WHERE "slug" = 'tarmoq'), 'Ofis tarmog‘i va Wi-Fi', 'ofis-tarmogi-va-wifi',
   'Uzilmaydigan internet va butun ofisga Wi-Fi. Tarmoq va Wi-Fi qamrovini tekshirish; kabel, kommutator va kirish nuqtalari; mehmon va ish tarmog‘ini ajratish.', 'network', 'QUOTE', (SELECT (regexp_replace("value"::jsonb #>> '{services,network,from}', '[^0-9]', '', 'g'))::bigint * 100 FROM "SiteSetting" WHERE "key" = 'homeFacts' AND "value" ~ '^\s*\{' AND ("value"::jsonb #>> '{services,network,from}') ~* '^\s*[0-9]{1,3}([  ]?[0-9]{3})*\s*(so.?m|сум|uzs)?\s*(/\s*(oy|мес\.?|month))?\s*$'), 'UZS', true, 'PUBLISHED', 20, '/xizmat/ofis-tarmogi-va-wifi-ornatish',
   '{"ru":{"name":"Сеть и Wi-Fi для офиса","description":"Стабильный интернет и Wi-Fi на весь офис."},"en":{"name":"Office network and Wi-Fi","description":"Stable internet and Wi-Fi across the office."}}'::jsonb,
   CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  ('svc-audit', (SELECT "id" FROM "ServiceCategory" WHERE "slug" = 'xavfsizlik'), 'Kiberxavfsizlik auditi', 'kiberxavfsizlik-auditi',
   'Zaif joylarni hujumchilardan oldin topamiz. Qamrov va yozma ruxsatni kelishish; tarmoq, server va ilovalarni tekshirish; xavf darajasi va tuzatish rejasi.', 'shield', 'QUOTE', NULL, 'UZS', true, 'PUBLISHED', 30, '/xizmat/kiberxavfsizlik-auditi',
   '{"ru":{"name":"Аудит кибербезопасности","description":"Найдём слабые места раньше злоумышленников."},"en":{"name":"Security audit","description":"We find weak spots before attackers do."}}'::jsonb,
   CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  ('svc-support', (SELECT "id" FROM "ServiceCategory" WHERE "slug" = 'tarmoq'), 'Oylik IT yordam', 'oylik-it-yordam',
   'Doimiy IT xodim o‘rniga oylik xizmat. Masofaviy va joyida yordam; monitoring va zaxira nusxalar nazorati; oylik holat hisoboti.', 'toolbox', 'MONTHLY', (SELECT (regexp_replace("value"::jsonb #>> '{services,support,from}', '[^0-9]', '', 'g'))::bigint * 100 FROM "SiteSetting" WHERE "key" = 'homeFacts' AND "value" ~ '^\s*\{' AND ("value"::jsonb #>> '{services,support,from}') ~* '^\s*[0-9]{1,3}([  ]?[0-9]{3})*\s*(so.?m|сум|uzs)?\s*(/\s*(oy|мес\.?|month))?\s*$'), 'UZS', true, 'PUBLISHED', 40, '/xizmat/kompaniyalar-uchun-it-yordam',
   '{"ru":{"name":"Ежемесячная IT-поддержка","description":"Вместо штатного айтишника — ежемесячный сервис."},"en":{"name":"Monthly IT support","description":"A monthly service instead of an in-house IT hire."}}'::jsonb,
   CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
ON CONFLICT DO NOTHING;
