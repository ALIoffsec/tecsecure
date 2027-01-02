-- AI helpers: a log of every model call, and what they prepared for staff. Only adds tables.
CREATE TABLE "AiRun" (
    "id" TEXT NOT NULL,
    "agent" TEXT NOT NULL,
    "status" TEXT NOT NULL,
    "model" TEXT NOT NULL,
    "inputTokens" INTEGER NOT NULL DEFAULT 0,
    "outputTokens" INTEGER NOT NULL DEFAULT 0,
    "durationMs" INTEGER NOT NULL DEFAULT 0,
    "error" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "AiRun_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "AiRun_agent_createdAt_idx" ON "AiRun"("agent", "createdAt");

CREATE TABLE "AiDraft" (
    "id" TEXT NOT NULL,
    "agent" TEXT NOT NULL,
    "targetId" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'PENDING',
    "payload" JSONB NOT NULL,
    "decidedById" TEXT,
    "decidedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "AiDraft_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "AiDraft_agent_status_createdAt_idx" ON "AiDraft"("agent", "status", "createdAt");
CREATE INDEX "AiDraft_agent_targetId_idx" ON "AiDraft"("agent", "targetId");
