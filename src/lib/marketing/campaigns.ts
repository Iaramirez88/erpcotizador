import type { MarketingCampaignStatus, MarketingChannel, Prisma } from '@prisma/client'
import { prisma } from '@/lib/prisma'
import { normalizeString } from '@/lib/crm'
import { parseJsonObject } from '@/lib/crm-omnichannel'
import { MARKETING_CHANNELS, type AudienceFilters, type CampaignMessageDesign } from '@/lib/marketing/types'
import { snapshotAudience } from '@/lib/marketing/audiences'
import { enqueuePendingRecipients, setCampaignStatus } from '@/lib/marketing/processor'
import { publishCampaignEvent } from '@/lib/marketing/events'

/** Servicio de campañas (CRUD + ciclo de vida). La autorización vive en las rutas. */

export function parseCampaignMessage(value: unknown): CampaignMessageDesign {
  const raw = parseJsonObject(value) as Partial<CampaignMessageDesign>
  return {
    kind: raw.kind === 'TEMPLATE' ? 'TEMPLATE' : 'SESSION',
    text: normalizeString(raw.text) || null,
    variables: Array.isArray(raw.variables) ? raw.variables.map((v) => normalizeString(v)).filter(Boolean) : [],
    templateName: normalizeString(raw.templateName) || null,
    templateLanguage: normalizeString(raw.templateLanguage) || null,
    templateComponents: Array.isArray(raw.templateComponents) ? raw.templateComponents : null,
    media: raw.media && typeof raw.media === 'object' ? (raw.media as CampaignMessageDesign['media']) : null,
    interactive: raw.interactive && typeof raw.interactive === 'object' ? (raw.interactive as CampaignMessageDesign['interactive']) : null,
  }
}

export function parseAudienceFilters(value: unknown): AudienceFilters {
  const raw = parseJsonObject(value) as Partial<AudienceFilters>
  const mode = raw.mode === 'CONTACTS' || raw.mode === 'FILTERS' ? raw.mode : 'ALL'
  return {
    mode,
    contactIds: Array.isArray(raw.contactIds) ? raw.contactIds.map((v) => normalizeString(v)).filter(Boolean) : [],
    logic: raw.logic === 'OR' ? 'OR' : 'AND',
    conditions: Array.isArray(raw.conditions) ? raw.conditions : [],
  }
}

export async function listCampaigns(empresaId: string) {
  return prisma.marketingCampaign.findMany({
    where: { empresaId },
    orderBy: { createdAt: 'desc' },
    include: {
      audience: true,
      _count: { select: { recipients: true } },
    },
  })
}

export async function getCampaign(empresaId: string, id: string) {
  return prisma.marketingCampaign.findFirst({
    where: { id, empresaId },
    include: { audience: true, account: { select: { id: true, name: true, provider: true, externalPhoneNumberId: true } } },
  })
}

export async function createCampaign(args: {
  empresaId: string
  sedeId: string | null
  userId: string
  name: string
  description?: string | null
  objective?: string | null
  communicationType?: string | null
  channel: MarketingChannel
  accountId?: string | null
  message?: unknown
  filters?: unknown
  timezone?: string | null
}) {
  return prisma.marketingCampaign.create({
    data: {
      empresaId: args.empresaId,
      sedeId: args.sedeId,
      name: args.name,
      description: normalizeString(args.description) || null,
      objective: normalizeString(args.objective) || null,
      communicationType: (normalizeString(args.communicationType)?.toUpperCase() as never) || 'GENERAL_INFO',
      channel: args.channel,
      accountId: args.accountId ?? null,
      messageJson: parseCampaignMessage(args.message) as Prisma.InputJsonValue,
      filtersJson: parseAudienceFilters(args.filters) as Prisma.InputJsonValue,
      timezone: normalizeString(args.timezone) || 'America/Bogota',
      createdById: args.userId,
    },
  })
}

export async function updateCampaign(args: {
  empresaId: string
  id: string
  data: {
    name?: string
    description?: string | null
    objective?: string | null
    communicationType?: string | null
    channel?: MarketingChannel
    accountId?: string | null
    message?: unknown
    filters?: unknown
    timezone?: string | null
    status?: MarketingCampaignStatus
  }
}) {
  const existing = await prisma.marketingCampaign.findFirst({ where: { id: args.id, empresaId: args.empresaId } })
  if (!existing) return null
  if (!['DRAFT', 'IN_REVIEW'].includes(existing.status)) {
    throw new Error('Solo se pueden editar campañas en borrador o en revisión.')
  }

  const patch: Prisma.MarketingCampaignUncheckedUpdateInput = {}
  if (args.data.name !== undefined) patch.name = args.data.name
  if (args.data.description !== undefined) patch.description = normalizeString(args.data.description) || null
  if (args.data.objective !== undefined) patch.objective = normalizeString(args.data.objective) || null
  if (args.data.communicationType !== undefined) patch.communicationType = (normalizeString(args.data.communicationType)?.toUpperCase() as never) || 'GENERAL_INFO'
  if (args.data.channel !== undefined) patch.channel = args.data.channel
  if (args.data.accountId !== undefined) patch.accountId = args.data.accountId ?? null
  if (args.data.message !== undefined) patch.messageJson = parseCampaignMessage(args.data.message) as Prisma.InputJsonValue
  if (args.data.filters !== undefined) patch.filtersJson = parseAudienceFilters(args.data.filters) as Prisma.InputJsonValue
  if (args.data.timezone !== undefined) patch.timezone = normalizeString(args.data.timezone) || 'America/Bogota'
  if (args.data.status !== undefined) patch.status = args.data.status

  return prisma.marketingCampaign.update({ where: { id: args.id }, data: patch })
}

export async function duplicateCampaign(empresaId: string, id: string, userId: string) {
  const source = await prisma.marketingCampaign.findFirst({ where: { id, empresaId } })
  if (!source) return null

  const copy = await prisma.marketingCampaign.create({
    data: {
      empresaId,
      sedeId: source.sedeId,
      name: `${source.name} (copia)`,
      description: source.description,
      objective: source.objective,
      communicationType: source.communicationType,
      channel: source.channel,
      accountId: source.accountId,
      status: 'DRAFT',
      messageJson: source.messageJson as Prisma.InputJsonValue,
      filtersJson: source.filtersJson as Prisma.InputJsonValue,
      timezone: source.timezone,
      createdById: userId,
    },
  })

  await publishCampaignEvent({ empresaId, campaignId: copy.id, eventType: 'CREATED', dedupeKey: `campaign:${copy.id}:created` })

  return copy
}

/** Confirma la campaña: congela la audiencia y programa o ejecuta. */
export async function confirmCampaign(args: {
  empresaId: string
  userId: string
  id: string
  filters?: unknown
  schedule?: 'now' | 'scheduled'
  scheduledAt?: string | null
}): Promise<{ campaign: unknown; recipients: number }> {
  const campaign = await prisma.marketingCampaign.findFirst({ where: { id: args.id, empresaId: args.empresaId } })
  if (!campaign) throw new Error('Campaña no encontrada')
  if (!campaign.accountId) throw new Error('Debes seleccionar una cuenta Meta de origen.')
  if (!MARKETING_CHANNELS.includes(campaign.channel)) throw new Error('Canal inválido')

  const filters = args.filters !== undefined ? parseAudienceFilters(args.filters) : parseAudienceFilters(campaign.filtersJson)

  const snapshot = await snapshotAudience({
    client: prisma,
    empresaId: args.empresaId,
    campaignId: campaign.id,
    accountId: campaign.accountId,
    channel: campaign.channel,
    design: parseCampaignMessage(campaign.messageJson),
    filters,
  })

  if (args.schedule === 'scheduled' && args.scheduledAt) {
    await prisma.marketingCampaign.update({
      where: { id: campaign.id },
      data: { status: 'SCHEDULED', scheduledAt: new Date(args.scheduledAt), timezone: campaign.timezone },
    })
    await publishCampaignEvent({ empresaId: args.empresaId, campaignId: campaign.id, eventType: 'SCHEDULED', dedupeKey: `campaign:${campaign.id}:scheduled` })
  } else {
    await setCampaignStatus({ campaignId: campaign.id, empresaId: args.empresaId, status: 'SENDING', eventType: 'STARTED' })
    const recipients = await enqueuePendingRecipients(campaign.id, args.empresaId)
    return { campaign, recipients }
  }

  return { campaign, recipients: snapshot.eligibleContacts }
}

/** Ejecuta las campañas programadas cuyo `scheduledAt` ya venció (para cron). */
export async function runDueScheduledCampaigns(): Promise<number> {
  const due = await prisma.marketingCampaign.findMany({
    where: { status: 'SCHEDULED', scheduledAt: { lte: new Date() } },
    select: { id: true, empresaId: true },
  })

  let started = 0
  for (const campaign of due) {
    await setCampaignStatus({ campaignId: campaign.id, empresaId: campaign.empresaId, status: 'SENDING', eventType: 'STARTED' })
    await enqueuePendingRecipients(campaign.id, campaign.empresaId)
    started += 1
  }

  return started
}

