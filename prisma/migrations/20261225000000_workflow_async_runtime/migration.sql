-- F4 · Runtime asíncrono (aditiva): espera persistente, reanudación,
-- cancelación y propiedad de ejecución (lease + heartbeat). Sin DROP ni renombres.

-- AlterEnum
ALTER TYPE "WorkflowRunStatus" ADD VALUE 'WAITING';
ALTER TYPE "WorkflowRunStatus" ADD VALUE 'CANCELED';

-- AlterTable
ALTER TABLE "workflow_runs"
ADD COLUMN "resumeAt" TIMESTAMP(3),
ADD COLUMN "resumeNodeId" TEXT,
ADD COLUMN "resumeStateJson" JSONB,
ADD COLUMN "contextJson" JSONB,
ADD COLUMN "attempt" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN "leaseOwner" TEXT,
ADD COLUMN "leaseExpiresAt" TIMESTAMP(3),
ADD COLUMN "heartbeatAt" TIMESTAMP(3),
ADD COLUMN "canceledAt" TIMESTAMP(3),
ADD COLUMN "canceledById" TEXT;

-- AlterTable
ALTER TABLE "workflow_run_steps" ADD COLUMN "attempt" INTEGER NOT NULL DEFAULT 0;

-- CreateIndex
CREATE INDEX "workflow_runs_empresaId_status_resumeAt_idx" ON "workflow_runs"("empresaId", "status", "resumeAt");
