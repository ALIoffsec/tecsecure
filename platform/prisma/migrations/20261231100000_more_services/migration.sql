-- More services in the services cart (spec 2026-12-06, "Kartalar va xizmatlar sahifasi"). INSERT only, idempotent.
-- The items of the old "full list of technical services" tabs become services of their own, each in its category.
-- No prices are made up: every new service is "price agreed" (startingPriceMinor NULL) until staff set one in admin.
-- Texts come from the old tab lists (messages.ts), in three languages.

-- 1. Categories for the page's chips: surveillance, network, computers and office, servers, audit and planning.
INSERT INTO "ServiceCategory" ("id", "name", "slug") VALUES
  ('svc-cat-office', 'Kompyuter va ofis', 'kompyuter'),
  ('svc-cat-server', 'Serverlar', 'server'),
  ('svc-cat-audit', 'Audit va loyiha', 'audit')
ON CONFLICT DO NOTHING;

-- 2. Two seeded services move to their new chip, only while staff have never edited them (updatedAt = createdAt,
--    still in the category the seed gave them). An edited service keeps whatever staff chose.
UPDATE "Service" SET "categoryId" = (SELECT "id" FROM "ServiceCategory" WHERE "slug" = 'audit')
WHERE "id" = 'svc-audit' AND "updatedAt" = "createdAt"
  AND "categoryId" = (SELECT "id" FROM "ServiceCategory" WHERE "slug" = 'xavfsizlik')
  AND EXISTS (SELECT 1 FROM "ServiceCategory" WHERE "slug" = 'audit');
UPDATE "Service" SET "categoryId" = (SELECT "id" FROM "ServiceCategory" WHERE "slug" = 'kompyuter')
WHERE "id" = 'svc-support' AND "updatedAt" = "createdAt"
  AND "categoryId" = (SELECT "id" FROM "ServiceCategory" WHERE "slug" = 'tarmoq')
  AND EXISTS (SELECT 1 FROM "ServiceCategory" WHERE "slug" = 'kompyuter');

-- 3. The new services. ON CONFLICT DO NOTHING: an id or slug that already exists is left exactly as it is.
INSERT INTO "Service" ("id", "categoryId", "name", "slug", "description", "icon", "pricingType", "startingPriceMinor", "currency", "availability", "status", "sortOrder", "seoPath", "translations", "createdAt", "updatedAt") VALUES
  ('svc-access-control', (SELECT "id" FROM "ServiceCategory" WHERE "slug" = 'xavfsizlik'), 'Kirishni nazorat qilish tizimlari', 'kirish-nazorati',
   'Kirishni nazorat qilish tizimlarini o‘rnatish.', 'shield', 'QUOTE', NULL, 'UZS', true, 'PUBLISHED', 15, NULL,
   '{"ru":{"name":"Контроль доступа","description":"Установка систем контроля доступа."},"en":{"name":"Access control","description":"Install access control systems."}}'::jsonb,
   CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  ('svc-network-setup', (SELECT "id" FROM "ServiceCategory" WHERE "slug" = 'tarmoq'), 'Tarmoqni sozlash: LAN, WAN, Wi-Fi, VPN', 'tarmoq-sozlash',
   'LAN/WAN/Internet/Wi-Fi/VPN tarmoqlarini sozlash va qo‘llab-quvvatlash.', 'network', 'QUOTE', NULL, 'UZS', true, 'PUBLISHED', 50, NULL,
   '{"ru":{"name":"Настройка сети: LAN, WAN, Wi-Fi, VPN","description":"Настройка и поддержка сетей LAN/WAN/Internet/Wi-Fi/VPN."},"en":{"name":"Network setup: LAN, WAN, Wi-Fi, VPN","description":"Configure and support LAN/WAN/Internet/Wi-Fi/VPN networks."}}'::jsonb,
   CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  ('svc-network-install', (SELECT "id" FROM "ServiceCategory" WHERE "slug" = 'tarmoq'), 'Server va tarmoq uskunalarini o‘rnatish', 'tarmoq-uskunalarini-ornatish',
   'Server, tarmoq uskunalari va LAN/WAN/Wi-Fi/VPN tizimlarini o‘rnatish.', 'settings', 'QUOTE', NULL, 'UZS', true, 'PUBLISHED', 60, NULL,
   '{"ru":{"name":"Установка серверов и сетевого оборудования","description":"Установка серверов, сетевого оборудования и систем LAN/WAN/Wi-Fi/VPN."},"en":{"name":"Server and network equipment installation","description":"Install servers, network equipment, and LAN/WAN/Wi-Fi/VPN systems."}}'::jsonb,
   CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  ('svc-ip-telephony', (SELECT "id" FROM "ServiceCategory" WHERE "slug" = 'tarmoq'), 'IP-telefoniya', 'ip-telefoniya',
   'IP-telefoniya tizimlarini o‘rnatish va sozlash.', 'phone', 'QUOTE', NULL, 'UZS', true, 'PUBLISHED', 70, NULL,
   '{"ru":{"name":"IP-телефония","description":"Установка и настройка IP-телефонии."},"en":{"name":"IP telephony","description":"Install and configure IP telephony."}}'::jsonb,
   CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  ('svc-office-equipment', (SELECT "id" FROM "ServiceCategory" WHERE "slug" = 'kompyuter'), 'Kompyuter, printer va ofis texnikasi', 'kompyuter-va-ofis-texnikasi',
   'Kompyuter, printer va ofis texnikasiga xizmat.', 'monitor', 'QUOTE', NULL, 'UZS', true, 'PUBLISHED', 80, NULL,
   '{"ru":{"name":"Компьютеры, принтеры и оргтехника","description":"Обслуживание компьютеров, принтеров и офисной техники."},"en":{"name":"PCs, printers and office equipment","description":"Support for PCs, printers, and office equipment."}}'::jsonb,
   CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  ('svc-video-conferencing', (SELECT "id" FROM "ServiceCategory" WHERE "slug" = 'kompyuter'), 'Videokonferensiya tizimlari', 'videokonferensiya',
   'Videokonferensiya tizimlarini o‘rnatish.', 'camera', 'QUOTE', NULL, 'UZS', true, 'PUBLISHED', 90, NULL,
   '{"ru":{"name":"Видеоконференцсвязь","description":"Установка систем видеоконференцсвязи."},"en":{"name":"Video conferencing","description":"Install video conferencing systems."}}'::jsonb,
   CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  ('svc-servers', (SELECT "id" FROM "ServiceCategory" WHERE "slug" = 'server'), 'Serverlar: Linux, Windows, DNS, e-mail, AD', 'serverlar',
   'Linux/Windows serverlar, DNS, e-mail, firewall va Active Directory.', 'server', 'QUOTE', NULL, 'UZS', true, 'PUBLISHED', 100, NULL,
   '{"ru":{"name":"Серверы: Linux, Windows, DNS, e-mail, AD","description":"Linux/Windows-серверы, DNS, e-mail, firewall и Active Directory."},"en":{"name":"Servers: Linux, Windows, DNS, email, AD","description":"Linux/Windows servers, DNS, email, firewall, and Active Directory."}}'::jsonb,
   CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  ('svc-databases', (SELECT "id" FROM "ServiceCategory" WHERE "slug" = 'server'), 'Oracle va MySQL bazalari', 'malumotlar-bazalari',
   'Oracle/MySQL ma’lumotlar bazalariga xizmat.', 'server', 'QUOTE', NULL, 'UZS', true, 'PUBLISHED', 110, NULL,
   '{"ru":{"name":"Базы данных Oracle и MySQL","description":"Обслуживание баз данных Oracle/MySQL."},"en":{"name":"Oracle and MySQL databases","description":"Support for Oracle/MySQL databases."}}'::jsonb,
   CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  ('svc-project-docs', (SELECT "id" FROM "ServiceCategory" WHERE "slug" = 'audit'), 'Texnik topshiriq va loyiha hujjatlari', 'loyiha-hujjatlari',
   'Texnik topshiriq va loyiha hujjatlarini tayyorlash.', 'clipboard', 'QUOTE', NULL, 'UZS', true, 'PUBLISHED', 120, NULL,
   '{"ru":{"name":"Техническое задание и проектная документация","description":"Подготовка технического задания и проектной документации."},"en":{"name":"Specifications and project documents","description":"Technical specifications and project documentation."}}'::jsonb,
   CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  ('svc-it-audit', (SELECT "id" FROM "ServiceCategory" WHERE "slug" = 'audit'), 'IT infratuzilmasi auditi', 'it-infratuzilmasi-auditi',
   'IT infratuzilmasi auditi: mavjud holatni o‘rganish va ustuvor ish rejasini tuzish.', 'clipboard', 'QUOTE', NULL, 'UZS', true, 'PUBLISHED', 130, NULL,
   '{"ru":{"name":"Аудит IT-инфраструктуры","description":"Аудит IT-инфраструктуры: оценка текущего состояния и приоритетный план."},"en":{"name":"IT infrastructure audit","description":"IT infrastructure audit: current-state review and a prioritised plan."}}'::jsonb,
   CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
ON CONFLICT DO NOTHING;
