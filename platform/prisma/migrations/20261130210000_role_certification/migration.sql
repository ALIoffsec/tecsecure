-- AlterTable
ALTER TABLE "LearningCertificate" ADD COLUMN     "acronymSnapshot" TEXT,
ADD COLUMN     "titleSnapshot" TEXT;

-- CreateTable
CREATE TABLE "RoleCertification" (
    "id" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'DRAFT',
    "data" JSONB NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "RoleCertification_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "RoleCertification_slug_key" ON "RoleCertification"("slug");
