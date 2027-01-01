-- CRM: roles, automatic distribution, deadlines, next steps and sums. ADD only.

ALTER TABLE "ServiceRequest" ADD COLUMN IF NOT EXISTS "technicianId" TEXT;
ALTER TABLE "ServiceRequest" ADD COLUMN IF NOT EXISTS "amountSom" INTEGER;
ALTER TABLE "ServiceRequest" ADD COLUMN IF NOT EXISTS "priority" TEXT NOT NULL DEFAULT 'NORMAL';
ALTER TABLE "ServiceRequest" ADD COLUMN IF NOT EXISTS "source" TEXT NOT NULL DEFAULT 'SITE';
ALTER TABLE "ServiceRequest" ADD COLUMN IF NOT EXISTS "lostReason" TEXT;
ALTER TABLE "ServiceRequest" ADD COLUMN IF NOT EXISTS "assignedAt" TIMESTAMP(3);
ALTER TABLE "ServiceRequest" ADD COLUMN IF NOT EXISTS "responseDueAt" TIMESTAMP(3);
ALTER TABLE "ServiceRequest" ADD COLUMN IF NOT EXISTS "firstResponseAt" TIMESTAMP(3);
ALTER TABLE "ServiceRequest" ADD COLUMN IF NOT EXISTS "stageChangedAt" TIMESTAMP(3);
ALTER TABLE "ServiceRequest" ADD COLUMN IF NOT EXISTS "reassignCount" INTEGER NOT NULL DEFAULT 0;
ALTER TABLE "ServiceRequest" ADD COLUMN IF NOT EXISTS "escalatedAt" TIMESTAMP(3);
ALTER TABLE "ServiceRequest" ADD COLUMN IF NOT EXISTS "visitAt" TIMESTAMP(3);
DO $$ BEGIN
  ALTER TABLE "ServiceRequest" ADD CONSTRAINT "ServiceRequest_technicianId_fkey" FOREIGN KEY ("technicianId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
CREATE INDEX IF NOT EXISTS "ServiceRequest_assigneeId_idx" ON "ServiceRequest"("assigneeId");
CREATE INDEX IF NOT EXISTS "ServiceRequest_technicianId_idx" ON "ServiceRequest"("technicianId");

-- A staff member's place in the CRM: role, availability and what they take.
CREATE TABLE IF NOT EXISTS "CrmMember" (
  "userId" TEXT NOT NULL,
  "role" TEXT NOT NULL,
  "receives" BOOLEAN NOT NULL DEFAULT true,
  "available" BOOLEAN NOT NULL DEFAULT true,
  "awayUntil" TIMESTAMP(3),
  "capacity" INTEGER NOT NULL DEFAULT 0,
  "serviceIds" JSONB NOT NULL DEFAULT '[]',
  "regions" JSONB NOT NULL DEFAULT '[]',
  "lastAssignedAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "CrmMember_pkey" PRIMARY KEY ("userId")
);
DO $$ BEGIN
  ALTER TABLE "CrmMember" ADD CONSTRAINT "CrmMember_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- The next step on a request: a call, a visit, a quote to send.
CREATE TABLE IF NOT EXISTS "CrmTask" (
  "id" TEXT NOT NULL,
  "requestId" TEXT NOT NULL,
  "assigneeId" TEXT,
  "createdById" TEXT,
  "kind" TEXT NOT NULL,
  "title" TEXT NOT NULL,
  "dueAt" TIMESTAMP(3) NOT NULL,
  "doneAt" TIMESTAMP(3),
  "result" TEXT,
  "remindedAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "CrmTask_pkey" PRIMARY KEY ("id")
);
CREATE INDEX IF NOT EXISTS "CrmTask_assigneeId_doneAt_dueAt_idx" ON "CrmTask"("assigneeId", "doneAt", "dueAt");
CREATE INDEX IF NOT EXISTS "CrmTask_requestId_doneAt_idx" ON "CrmTask"("requestId", "doneAt");
CREATE INDEX IF NOT EXISTS "CrmTask_doneAt_dueAt_idx" ON "CrmTask"("doneAt", "dueAt");
DO $$ BEGIN
  ALTER TABLE "CrmTask" ADD CONSTRAINT "CrmTask_requestId_fkey" FOREIGN KEY ("requestId") REFERENCES "ServiceRequest"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE "CrmTask" ADD CONSTRAINT "CrmTask_assigneeId_fkey" FOREIGN KEY ("assigneeId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE "CrmTask" ADD CONSTRAINT "CrmTask_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
