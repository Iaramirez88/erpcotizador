-- Módulo Campañas y Difusión: entidades de marketing por encima del CRM.
-- Reutiliza CrmContactConsent (consentimiento) y CrmChannelConnection (canales Meta).

-- AlterEnum: ampliar canales de consentimiento
ALTER TYPE "CrmContactChannel" ADD VALUE IF NOT EXISTS 'INSTAGRAM';
ALTER TYPE "CrmContactChannel" ADD VALUE IF NOT EXISTS 'MESSENGER';

-- CreateEnum
CREATE TYPE "MarketingChannel" AS ENUM ('WHATSAPP', 'INSTAGRAM', 'MESSENGER');
CREATE TYPE "MarketingCampaignStatus" AS ENUM ('DRAFT', 'IN_REVIEW', 'SCHEDULED', 'PREPARING', 'SENDING', 'PAUSED', 'COMPLETED', 'CANCELLED', 'FAILED');
CREATE TYPE "MarketingCommunicationType" AS ENUM ('GENERAL_INFO', 'IMPORTANT_NOTICE', 'PROMOTION', 'NEWS', 'REMINDER', 'COMMERCIAL_FOLLOWUP', 'CUSTOMER_REACTIVATION');
CREATE TYPE "MarketingRecipientStatus" AS ENUM ('PENDING', 'QUEUED', 'SENDING', 'SENT', 'DELIVERED', 'READ', 'FAILED', 'REPLIED', 'EXCLUDED', 'CANCELLED');
CREATE TYPE "MarketingTemplateStatus" AS ENUM ('PENDING', 'APPROVED', 'REJECTED', 'PAUSED', 'DISABLED');
CREATE TYPE "MarketingCampaignEventType" AS ENUM ('CREATED', 'SCHEDULED', 'STARTED', 'PAUSED', 'RESUMED', 'COMPLETED', 'FAILED', 'CANCELLED', 'MESSAGE_SENT', 'MESSAGE_DELIVERED', 'MESSAGE_READ', 'MESSAGE_FAILED', 'MESSAGE_REPLIED', 'RECIPIENT_EXCLUDED');

-- CreateTable
CREATE TABLE "marketing_campaigns" (
    "id" TEXT NOT NULL,
    "empresaId" TEXT NOT NULL,
    "sedeId" TEXT,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "objective" TEXT,
    "communicationType" "MarketingCommunicationType" NOT NULL DEFAULT 'GENERAL_INFO',
    "channel" "MarketingChannel" NOT NULL,
    "accountId" TEXT,
    "status" "MarketingCampaignStatus" NOT NULL DEFAULT 'DRAFT',
    "scheduledAt" TIMESTAMP(3),
    "timezone" TEXT NOT NULL DEFAULT 'America/Bogota',
    "messageJson" JSONB NOT NULL DEFAULT '{}',
    "filtersJson" JSONB NOT NULL DEFAULT '{}',
    "templateId" TEXT,
    "createdById" TEXT NOT NULL,
    "startedAt" TIMESTAMP(3),
    "completedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "marketing_campaigns_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "marketing_campaign_audiences" (
    "id" TEXT NOT NULL,
    "campaignId" TEXT NOT NULL,
    "filtersJson" JSONB NOT NULL DEFAULT '{}',
    "totalContacts" INTEGER NOT NULL DEFAULT 0,
    "eligibleContacts" INTEGER NOT NULL DEFAULT 0,
    "excludedContacts" INTEGER NOT NULL DEFAULT 0,
    "exclusionReasonsJson" JSONB NOT NULL DEFAULT '{}',
    "snapshotAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "marketing_campaign_audiences_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "marketing_campaign_recipients" (
    "id" TEXT NOT NULL,
    "empresaId" TEXT NOT NULL,
    "campaignId" TEXT NOT NULL,
    "contactId" TEXT,
    "channel" "MarketingChannel" NOT NULL,
    "recipientIdentifier" TEXT NOT NULL,
    "status" "MarketingRecipientStatus" NOT NULL DEFAULT 'PENDING',
    "metaMessageId" TEXT,
    "errorCode" TEXT,
    "errorMessage" TEXT,
    "attempts" INTEGER NOT NULL DEFAULT 0,
    "sentAt" TIMESTAMP(3),
    "deliveredAt" TIMESTAMP(3),
    "readAt" TIMESTAMP(3),
    "repliedAt" TIMESTAMP(3),
    "metaPayloadJson" JSONB NOT NULL DEFAULT '{}',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "marketing_campaign_recipients_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "marketing_message_templates" (
    "id" TEXT NOT NULL,
    "empresaId" TEXT NOT NULL,
    "channel" "MarketingChannel" NOT NULL DEFAULT 'WHATSAPP',
    "accountId" TEXT,
    "metaTemplateId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "language" TEXT NOT NULL DEFAULT 'es',
    "category" TEXT,
    "status" "MarketingTemplateStatus" NOT NULL DEFAULT 'PENDING',
    "componentsJson" JSONB NOT NULL DEFAULT '{}',
    "syncedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "marketing_message_templates_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "marketing_suppressions" (
    "id" TEXT NOT NULL,
    "empresaId" TEXT NOT NULL,
    "contactId" TEXT NOT NULL,
    "channel" "MarketingChannel" NOT NULL,
    "reason" TEXT,
    "createdById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "marketing_suppressions_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "marketing_campaign_events" (
    "id" TEXT NOT NULL,
    "empresaId" TEXT NOT NULL,
    "campaignId" TEXT,
    "recipientId" TEXT,
    "eventType" "MarketingCampaignEventType" NOT NULL,
    "eventDataJson" JSONB NOT NULL DEFAULT '{}',
    "dedupeKey" TEXT,
    "occurredAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "marketing_campaign_events_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "marketing_campaigns_empresaId_status_createdAt_idx" ON "marketing_campaigns"("empresaId", "status", "createdAt");
CREATE INDEX "marketing_campaigns_empresaId_channel_status_idx" ON "marketing_campaigns"("empresaId", "channel", "status");
CREATE INDEX "marketing_campaigns_empresaId_sedeId_idx" ON "marketing_campaigns"("empresaId", "sedeId");
CREATE INDEX "marketing_campaigns_accountId_idx" ON "marketing_campaigns"("accountId");

CREATE UNIQUE INDEX "marketing_campaign_audiences_campaignId_key" ON "marketing_campaign_audiences"("campaignId");

CREATE UNIQUE INDEX "marketing_campaign_recipients_campaignId_contactId_key" ON "marketing_campaign_recipients"("campaignId", "contactId");
CREATE INDEX "marketing_campaign_recipients_empresaId_campaignId_status_idx" ON "marketing_campaign_recipients"("empresaId", "campaignId", "status");
CREATE INDEX "marketing_campaign_recipients_campaignId_status_idx" ON "marketing_campaign_recipients"("campaignId", "status");
CREATE INDEX "marketing_campaign_recipients_metaMessageId_idx" ON "marketing_campaign_recipients"("metaMessageId");

CREATE UNIQUE INDEX "marketing_message_templates_empresaId_accountId_metaTemplateId_key" ON "marketing_message_templates"("empresaId", "accountId", "metaTemplateId");
CREATE INDEX "marketing_message_templates_empresaId_channel_status_idx" ON "marketing_message_templates"("empresaId", "channel", "status");

CREATE UNIQUE INDEX "marketing_suppressions_empresaId_contactId_channel_key" ON "marketing_suppressions"("empresaId", "contactId", "channel");
CREATE INDEX "marketing_suppressions_empresaId_channel_idx" ON "marketing_suppressions"("empresaId", "channel");

CREATE UNIQUE INDEX "marketing_campaign_events_dedupeKey_key" ON "marketing_campaign_events"("dedupeKey");
CREATE INDEX "marketing_campaign_events_empresaId_eventType_occurredAt_idx" ON "marketing_campaign_events"("empresaId", "eventType", "occurredAt");
CREATE INDEX "marketing_campaign_events_campaignId_eventType_idx" ON "marketing_campaign_events"("campaignId", "eventType");

-- AddForeignKey
ALTER TABLE "marketing_campaigns" ADD CONSTRAINT "marketing_campaigns_empresaId_fkey" FOREIGN KEY ("empresaId") REFERENCES "empresas"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "marketing_campaigns" ADD CONSTRAINT "marketing_campaigns_sedeId_fkey" FOREIGN KEY ("sedeId") REFERENCES "sedes"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "marketing_campaigns" ADD CONSTRAINT "marketing_campaigns_accountId_fkey" FOREIGN KEY ("accountId") REFERENCES "crm_channel_connections"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "marketing_campaigns" ADD CONSTRAINT "marketing_campaigns_templateId_fkey" FOREIGN KEY ("templateId") REFERENCES "marketing_message_templates"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "marketing_campaigns" ADD CONSTRAINT "marketing_campaigns_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "marketing_campaign_audiences" ADD CONSTRAINT "marketing_campaign_audiences_campaignId_fkey" FOREIGN KEY ("campaignId") REFERENCES "marketing_campaigns"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "marketing_campaign_recipients" ADD CONSTRAINT "marketing_campaign_recipients_empresaId_fkey" FOREIGN KEY ("empresaId") REFERENCES "empresas"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "marketing_campaign_recipients" ADD CONSTRAINT "marketing_campaign_recipients_campaignId_fkey" FOREIGN KEY ("campaignId") REFERENCES "marketing_campaigns"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "marketing_campaign_recipients" ADD CONSTRAINT "marketing_campaign_recipients_contactId_fkey" FOREIGN KEY ("contactId") REFERENCES "crm_contacts"("id") ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "marketing_message_templates" ADD CONSTRAINT "marketing_message_templates_empresaId_fkey" FOREIGN KEY ("empresaId") REFERENCES "empresas"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "marketing_message_templates" ADD CONSTRAINT "marketing_message_templates_accountId_fkey" FOREIGN KEY ("accountId") REFERENCES "crm_channel_connections"("id") ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "marketing_suppressions" ADD CONSTRAINT "marketing_suppressions_empresaId_fkey" FOREIGN KEY ("empresaId") REFERENCES "empresas"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "marketing_suppressions" ADD CONSTRAINT "marketing_suppressions_contactId_fkey" FOREIGN KEY ("contactId") REFERENCES "crm_contacts"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "marketing_suppressions" ADD CONSTRAINT "marketing_suppressions_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "marketing_campaign_events" ADD CONSTRAINT "marketing_campaign_events_empresaId_fkey" FOREIGN KEY ("empresaId") REFERENCES "empresas"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "marketing_campaign_events" ADD CONSTRAINT "marketing_campaign_events_campaignId_fkey" FOREIGN KEY ("campaignId") REFERENCES "marketing_campaigns"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "marketing_campaign_events" ADD CONSTRAINT "marketing_campaign_events_recipientId_fkey" FOREIGN KEY ("recipientId") REFERENCES "marketing_campaign_recipients"("id") ON DELETE CASCADE ON UPDATE CASCADE;

