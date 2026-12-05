-- Staff Mini App (spec 2026-12-06): ADD only.

-- Who looks after a request or a conversation ("Assigned to me").
ALTER TABLE "ServiceRequest" ADD COLUMN IF NOT EXISTS "assigneeId" TEXT;
ALTER TABLE "PortalConversation" ADD COLUMN IF NOT EXISTS "assigneeId" TEXT;
DO $$ BEGIN
  ALTER TABLE "ServiceRequest" ADD CONSTRAINT "ServiceRequest_assigneeId_fkey" FOREIGN KEY ("assigneeId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE "PortalConversation" ADD CONSTRAINT "PortalConversation_assigneeId_fkey" FOREIGN KEY ("assigneeId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
CREATE INDEX IF NOT EXISTS "ServiceRequest_assigneeId_idx" ON "ServiceRequest"("assigneeId");
CREATE INDEX IF NOT EXISTS "PortalConversation_assigneeId_idx" ON "PortalConversation"("assigneeId");

-- A picture attached to a staff reply.
ALTER TABLE "PortalMessage" ADD COLUMN IF NOT EXISTS "mediaId" TEXT;

-- Internal notes on a request (never shown to the customer).
CREATE TABLE IF NOT EXISTS "RequestNote" (
  "id" TEXT NOT NULL,
  "requestId" TEXT NOT NULL,
  "authorId" TEXT,
  "body" TEXT NOT NULL,
  "mediaId" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "RequestNote_pkey" PRIMARY KEY ("id")
);
CREATE INDEX IF NOT EXISTS "RequestNote_requestId_createdAt_idx" ON "RequestNote"("requestId", "createdAt");
DO $$ BEGIN
  ALTER TABLE "RequestNote" ADD CONSTRAINT "RequestNote_requestId_fkey" FOREIGN KEY ("requestId") REFERENCES "ServiceRequest"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE "RequestNote" ADD CONSTRAINT "RequestNote_authorId_fkey" FOREIGN KEY ("authorId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
