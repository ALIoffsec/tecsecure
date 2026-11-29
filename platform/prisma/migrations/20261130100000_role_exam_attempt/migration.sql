-- CreateTable
CREATE TABLE "LearningRoleExamAttempt" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "certSlug" TEXT NOT NULL,
    "attempt" INTEGER NOT NULL DEFAULT 1,
    "startedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "deadlineAt" TIMESTAMP(3) NOT NULL,
    "flags" JSONB,
    "reportMediaId" TEXT,
    "submittedAt" TIMESTAMP(3),
    "reviewerId" TEXT,
    "decision" TEXT,
    "feedback" TEXT,
    "reviewedAt" TIMESTAMP(3),

    CONSTRAINT "LearningRoleExamAttempt_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "LearningRoleExamAttempt_userId_certSlug_idx" ON "LearningRoleExamAttempt"("userId", "certSlug");

-- CreateIndex
CREATE INDEX "LearningRoleExamAttempt_submittedAt_idx" ON "LearningRoleExamAttempt"("submittedAt");

-- AddForeignKey
ALTER TABLE "LearningRoleExamAttempt" ADD CONSTRAINT "LearningRoleExamAttempt_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
