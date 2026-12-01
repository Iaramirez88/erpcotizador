-- M10 · CRM pipeline: etapas personalizables (clave libre) en leads y oportunidades.
-- Migración aditiva. `crm_stage_settings` sigue siendo el embudo por defecto (clave enum);
-- `stagesJson` de `crm_pipelines` ahora admite claves libres por tablero.

-- AlterTable
ALTER TABLE "crm_leads" ADD COLUMN "pipelineId" TEXT;
ALTER TABLE "crm_leads" ADD COLUMN "pipelineStageId" TEXT;

-- AlterTable
ALTER TABLE "crm_opportunities" ADD COLUMN "pipelineStageId" TEXT;

-- CreateIndex
CREATE INDEX "crm_leads_empresaId_pipelineId_pipelineStageId_idx" ON "crm_leads"("empresaId", "pipelineId", "pipelineStageId");

-- AddForeignKey
ALTER TABLE "crm_leads" ADD CONSTRAINT "crm_leads_pipelineId_fkey" FOREIGN KEY ("pipelineId") REFERENCES "crm_pipelines"("id") ON DELETE SET NULL ON UPDATE CASCADE;
