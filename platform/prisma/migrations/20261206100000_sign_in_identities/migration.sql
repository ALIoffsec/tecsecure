-- Sign-in identities (spec 2026-12-06): ADD columns and a one-time data fix. Idempotent.

-- 1. Who chose their password, and which email addresses were proved.
ALTER TABLE "User" ADD COLUMN IF NOT EXISTS "passwordSet" BOOLEAN NOT NULL DEFAULT true;
ALTER TABLE "User" ADD COLUMN IF NOT EXISTS "emailVerifiedAt" TIMESTAMP(3);

-- Accounts opened by Telegram or phone (stand-in address) or by OAuth have a random password nobody knows.
UPDATE "User" SET "passwordSet" = false
WHERE "passwordSet" = true
  AND "deletedAt" IS NULL
  AND ("email" LIKE '%@accounts.tecsecure.invalid' OR EXISTS (SELECT 1 FROM "OAuthAccount" o WHERE o."userId" = "User"."id"));

-- An address an OAuth provider gave us counts as proved.
UPDATE "User" SET "emailVerifiedAt" = "createdAt"
WHERE "emailVerifiedAt" IS NULL
  AND "deletedAt" IS NULL
  AND "email" NOT LIKE '%.invalid'
  AND EXISTS (SELECT 1 FROM "OAuthAccount" o WHERE o."userId" = "User"."id");

-- 2. A deleted account keeps no way to sign in (accounts deleted before account-anonymize cleared these).
-- Expected on production (2026-12-06, read-only check): 2 deleted accounts still hold a Telegram chat.
UPDATE "User" SET "telegramChatId" = NULL, "telegramLinkToken" = NULL, "telegramLinkExpiresAt" = NULL, "phone" = NULL, "phoneVerifiedAt" = NULL
WHERE "deletedAt" IS NOT NULL
  AND ("telegramChatId" IS NOT NULL OR "telegramLinkToken" IS NOT NULL OR "phone" IS NOT NULL OR "phoneVerifiedAt" IS NOT NULL);

DELETE FROM "OAuthAccount" WHERE "userId" IN (SELECT "id" FROM "User" WHERE "deletedAt" IS NOT NULL);
