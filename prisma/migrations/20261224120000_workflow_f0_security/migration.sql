-- F0 · Seguridad de Workflows (aditiva, sin DROP ni renombres)
-- 1) Actor de ejecución (P1)
-- 2) Sede del workflow y sede efectiva del run (D1)
-- 3) Publicador separado del creador y del actor (P1)
-- 4) Log de solicitudes al webhook público

-- CreateEnum
CREATE TYPE "WorkflowActorKind" AS ENUM ('USER', 'SYSTEM');

-- AlterTable
ALTER TABLE "workflows"
ADD COLUMN "sedeId" TEXT,
ADD COLUMN "publishedById" TEXT,
ADD COLUMN "publishedAt" TIMESTAMP(3);

-- AlterTable
ALTER TABLE "workflow_runs"
ADD COLUMN "actorKind" "WorkflowActorKind",
ADD COLUMN "actorUserId" TEXT,
ADD COLUMN "sedeId" TEXT,
ADD COLUMN "sedeSource" TEXT,
ADD COLUMN "triggerMethod" TEXT;

-- CreateTable
CREATE TABLE "workflow_webhook_requests" (
    "id" TEXT NOT NULL,
    "empresaId" TEXT NOT NULL,
    "workflowId" TEXT,
    "tokenHash" TEXT NOT NULL,
    "method" TEXT NOT NULL,
    "headersRedactedJson" JSONB NOT NULL DEFAULT '{}',
    "queryJson" JSONB NOT NULL DEFAULT '{}',
    "bodyJson" JSONB,
    "bodySize" INTEGER NOT NULL DEFAULT 0,
    "ip" TEXT,
    "userAgent" TEXT,
    "authMode" TEXT NOT NULL,
    "authOk" BOOLEAN NOT NULL,
    "httpStatus" INTEGER NOT NULL,
    "runId" TEXT,
    "errorMessage" TEXT,
    "receivedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "durationMs" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "workflow_webhook_requests_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "workflows_empresaId_sedeId_status_idx" ON "workflows"("empresaId", "sedeId", "status");

-- CreateIndex
CREATE INDEX "workflow_runs_empresaId_sedeId_startedAt_idx" ON "workflow_runs"("empresaId", "sedeId", "startedAt");

-- CreateIndex
CREATE INDEX "workflow_webhook_requests_empresaId_receivedAt_idx" ON "workflow_webhook_requests"("empresaId", "receivedAt");

-- CreateIndex
CREATE INDEX "workflow_webhook_requests_workflowId_receivedAt_idx" ON "workflow_webhook_requests"("workflowId", "receivedAt");

-- CreateIndex
CREATE INDEX "workflow_webhook_requests_tokenHash_receivedAt_idx" ON "workflow_webhook_requests"("tokenHash", "receivedAt");

-- AddForeignKey
ALTER TABLE "workflows" ADD CONSTRAINT "workflows_sedeId_fkey" FOREIGN KEY ("sedeId") REFERENCES "sedes"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "workflow_runs" ADD CONSTRAINT "workflow_runs_sedeId_fkey" FOREIGN KEY ("sedeId") REFERENCES "sedes"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "workflow_webhook_requests" ADD CONSTRAINT "workflow_webhook_requests_empresaId_fkey" FOREIGN KEY ("empresaId") REFERENCES "empresas"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "workflow_webhook_requests" ADD CONSTRAINT "workflow_webhook_requests_workflowId_fkey" FOREIGN KEY ("workflowId") REFERENCES "workflows"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- Backfill 1: actor de los runs existentes (MANUAL → USER, resto → SYSTEM)
UPDATE "workflow_runs"
SET "actorKind" = CASE
    WHEN "triggerKind" = 'MANUAL' THEN 'USER'::"WorkflowActorKind"
    ELSE 'SYSTEM'::"WorkflowActorKind"
END
WHERE "actorKind" IS NULL;

-- Backfill 2: sede de los workflows existentes = sede por defecto del creador
-- (solo si el creador sigue en la misma empresa y la sede pertenece a esa empresa).
-- Si el creador no tiene sede determinable, el workflow queda como workflow de
-- empresa (sedeId NULL) y exige alcance EMPRESA (regla D1).
UPDATE "workflows" w
SET "sedeId" = u."sedeDefaultId"
FROM "users" u
WHERE w."sedeId" IS NULL
  AND u."id" = w."createdById"
  AND u."empresaId" = w."empresaId"
  AND u."sedeDefaultId" IS NOT NULL
  AND EXISTS (
      SELECT 1 FROM "sedes" s
      WHERE s."id" = u."sedeDefaultId" AND s."empresaId" = w."empresaId"
  );

-- Backfill 3: si el creador no tiene sede por defecto, usar su primera membresía
-- (la más antigua) dentro de la misma empresa.
UPDATE "workflows" w
SET "sedeId" = oldest."sedeId"
FROM (
    SELECT DISTINCT ON (m."userId") m."userId", m."sedeId"
    FROM "sede_memberships" m
    ORDER BY m."userId", m."createdAt" ASC
) oldest
WHERE w."sedeId" IS NULL
  AND oldest."userId" = w."createdById"
  AND EXISTS (
      SELECT 1 FROM "sedes" s
      WHERE s."id" = oldest."sedeId" AND s."empresaId" = w."empresaId"
  );
