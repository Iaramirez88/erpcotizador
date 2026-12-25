-- AlterEnum
ALTER TYPE "DianDocumentType" ADD VALUE 'SUPPORT_DOCUMENT';

-- AlterEnum
ALTER TYPE "DianDocumentType" ADD VALUE 'ADJUSTMENT_NOTE';

-- CreateEnum
CREATE TYPE "DianTransmissionStatus" AS ENUM ('PENDING', 'ACCEPTED', 'REJECTED', 'ERROR_COMMUNICATION');

-- CreateTable
CREATE TABLE "dian_provider_connections" (
    "id" TEXT NOT NULL,
    "empresaId" TEXT NOT NULL,
    "provider" TEXT NOT NULL,
    "environment" TEXT NOT NULL DEFAULT 'SANDBOX',
    "label" TEXT,
    "config" JSONB NOT NULL DEFAULT '{}',
    "credentialsEncrypted" TEXT,
    "isActive" BOOLEAN NOT NULL DEFAULT false,
    "status" TEXT NOT NULL DEFAULT 'NOT_CONFIGURED',
    "lastTestedAt" TIMESTAMP(3),
    "lastError" TEXT,
    "createdById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "dian_provider_connections_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "dian_config_audit_events" (
    "id" TEXT NOT NULL,
    "empresaId" TEXT NOT NULL,
    "actorId" TEXT,
    "action" TEXT NOT NULL,
    "target" TEXT NOT NULL,
    "targetId" TEXT,
    "changes" JSONB NOT NULL DEFAULT '{}',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "dian_config_audit_events_pkey" PRIMARY KEY ("id")
);

-- AlterTable
ALTER TABLE "dian_electronic_documents" ADD COLUMN "providerConnectionId" TEXT,
ADD COLUMN "transmissionStatus" "DianTransmissionStatus" NOT NULL DEFAULT 'PENDING',
ADD COLUMN "idempotencyKey" TEXT;

-- CreateIndex
CREATE INDEX "dian_provider_connections_empresaId_idx" ON "dian_provider_connections"("empresaId");

-- CreateIndex
CREATE UNIQUE INDEX "dian_provider_connections_empresaId_provider_key" ON "dian_provider_connections"("empresaId", "provider");

-- CreateIndex
CREATE INDEX "dian_config_audit_events_empresaId_createdAt_idx" ON "dian_config_audit_events"("empresaId", "createdAt");

-- CreateIndex
CREATE INDEX "dian_config_audit_events_target_targetId_idx" ON "dian_config_audit_events"("target", "targetId");

-- CreateIndex
CREATE INDEX "dian_electronic_documents_providerConnectionId_idx" ON "dian_electronic_documents"("providerConnectionId");

-- CreateIndex
CREATE INDEX "dian_electronic_documents_empresaId_transmissionStatus_idx" ON "dian_electronic_documents"("empresaId", "transmissionStatus");

-- CreateIndex
CREATE UNIQUE INDEX "dian_electronic_documents_empresaId_idempotencyKey_key" ON "dian_electronic_documents"("empresaId", "idempotencyKey");

-- AddForeignKey
ALTER TABLE "dian_provider_connections" ADD CONSTRAINT "dian_provider_connections_empresaId_fkey" FOREIGN KEY ("empresaId") REFERENCES "empresas"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "dian_provider_connections" ADD CONSTRAINT "dian_provider_connections_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "dian_config_audit_events" ADD CONSTRAINT "dian_config_audit_events_empresaId_fkey" FOREIGN KEY ("empresaId") REFERENCES "empresas"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "dian_config_audit_events" ADD CONSTRAINT "dian_config_audit_events_actorId_fkey" FOREIGN KEY ("actorId") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "dian_electronic_documents" ADD CONSTRAINT "dian_electronic_documents_providerConnectionId_fkey" FOREIGN KEY ("providerConnectionId") REFERENCES "dian_provider_connections"("id") ON DELETE SET NULL ON UPDATE CASCADE;
