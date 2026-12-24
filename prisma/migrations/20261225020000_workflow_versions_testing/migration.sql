-- F7 · Versiones, publicación, token de pruebas e idempotencia (aditiva).

-- AlterEnum
ALTER TYPE "WorkflowStatus" ADD VALUE 'TESTING';

-- CreateEnum
CREATE TYPE "WorkflowVersionStatus" AS ENUM ('DRAFT', 'PUBLISHED', 'ARCHIVED');

-- AlterTable
ALTER TABLE "workflows"
ADD COLUMN "webhookTestToken" TEXT,
ADD COLUMN "publishedVersionId" TEXT;

-- AlterTable
ALTER TABLE "workflow_runs"
ADD COLUMN "workflowVersionId" TEXT,
ADD COLUMN "idempotencyKey" TEXT;

-- CreateTable
CREATE TABLE "workflow_versions" (
    "id" TEXT NOT NULL,
    "empresaId" TEXT NOT NULL,
    "workflowId" TEXT NOT NULL,
    "version" INTEGER NOT NULL,
    "status" "WorkflowVersionStatus" NOT NULL DEFAULT 'PUBLISHED',
    "definitionJson" JSONB NOT NULL,
    "triggerJson" JSONB NOT NULL,
    "changelog" TEXT,
    "createdById" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "publishedAt" TIMESTAMP(3),

    CONSTRAINT "workflow_versions_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "workflows_webhookTestToken_key" ON "workflows"("webhookTestToken");
CREATE UNIQUE INDEX "workflow_versions_workflowId_version_key" ON "workflow_versions"("workflowId", "version");
CREATE INDEX "workflow_versions_empresaId_workflowId_idx" ON "workflow_versions"("empresaId", "workflowId");
CREATE UNIQUE INDEX "workflow_runs_empresaId_idempotencyKey_key" ON "workflow_runs"("empresaId", "idempotencyKey");

-- AddForeignKey
ALTER TABLE "workflows" ADD CONSTRAINT "workflows_publishedVersionId_fkey" FOREIGN KEY ("publishedVersionId") REFERENCES "workflow_versions"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "workflow_versions" ADD CONSTRAINT "workflow_versions_empresaId_fkey" FOREIGN KEY ("empresaId") REFERENCES "empresas"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "workflow_versions" ADD CONSTRAINT "workflow_versions_workflowId_fkey" FOREIGN KEY ("workflowId") REFERENCES "workflows"("id") ON DELETE CASCADE ON UPDATE CASCADE;
