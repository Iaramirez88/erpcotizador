import type { MarketingChannel, Prisma, PrismaClient } from '@prisma/client'
import { prisma } from '@/lib/prisma'
import { normalizeWhatsAppRecipient } from '@/lib/crm-whatsapp'
import { normalizeString } from '@/lib/crm'
import {
  marketingChannelToConsentChannel,
  type AudienceCondition,
  type AudienceFilters,
  type CampaignMessageDesign,
} from '@/lib/marketing/types'

/**
 * Motor de segmentación reutilizable.
 * Construye audiencias desde `CrmContact` y aplica reglas de elegibilidad por canal
 * (identificador válido, consentimiento, supresiones, DO_NOT_CONTACT, interacción previa).
 * Nunca carga todos los contactos en memoria: pagina en lotes.
 */

export type MarketingAudienceClient = Pick<
  PrismaClient,
  | 'crmContact'
  | 'crmContactConsent'
  | 'marketingSuppression'
  | 'crmConversation'
  | 'marketingCampaignRecipient'
  | 'marketingCampaignAudience'
>

const AUDIENCE_PAGE_SIZE = 250
const PREVIEW_SCAN_LIMIT = 5000

function toStrArray(value: unknown): string[] {
  if (Array.isArray(value)) return value.map((item) => normalizeString(item)).filter(Boolean)
  const single = normalizeString(value)
  return single ? [single] : []
}

function conditionToWhere(condition: AudienceCondition): Prisma.CrmContactWhereInput | null {
  const values = toStrArray(condition.value)
  switch (condition.field) {
    case 'clients':
      return condition.operator === 'not' ? { clienteId: null } : { clienteId: { not: null } }
    case 'prospects':
      return condition.operator === 'not' ? { leadId: null } : { leadId: { not: null } }
    case 'leads':
      return values.length ? { lead: { lifecycleStatus: { in: values as never } } } : null
    case 'ciudad':
      if (condition.operator === 'in') return values.length ? { ciudad: { in: values } } : null
      return values.length ? { ciudad: { equals: values[0], mode: 'insensitive' } } : null
    case 'departamento':
      if (condition.operator === 'in') return values.length ? { departamento: { in: values } } : null
      return values.length ? { departamento: { equals: values[0], mode: 'insensitive' } } : null
    case 'tags':
      if (condition.operator === 'in') return values.length ? { tags: { hasSome: values } } : null
      return values.length ? { tags: { has: values[0] } } : null
    case 'empresa':
      return values.length ? { empresaNombre: { contains: values[0], mode: 'insensitive' } } : null
    case 'asesor':
      if (condition.operator === 'not') return values.length ? { ownerUserId: { notIn: values } } : null
      return values.length ? { ownerUserId: { in: values } } : null
    case 'createdAfter':
      return condition.value ? { createdAt: { gte: new Date(String(condition.value)) } } : null
    case 'lastInteractionAfter':
      return condition.value ? { lastInteractionAt: { gte: new Date(String(condition.value)) } } : null
    case 'commercialStatus':
      return values.length ? { status: { in: values as never } } : null
    case 'pipelineStage':
      return values.length ? { lead: { pipelineStageId: { in: values } } } : null
    default:
      return null
  }
}

export function buildAudienceWhere(filters: AudienceFilters): Prisma.CrmContactWhereInput {
  if (filters.mode === 'CONTACTS') {
    const ids = toStrArray(filters.contactIds)
    return { id: { in: ids } }
  }

  if (filters.mode === 'FILTERS' && Array.isArray(filters.conditions) && filters.conditions.length) {
    const fragments = filters.conditions
      .map(conditionToWhere)
      .filter((item): item is Prisma.CrmContactWhereInput => Boolean(item))
    if (!fragments.length) return {}
    return filters.logic === 'OR' ? { OR: fragments } : { AND: fragments }
  }

  return {}
}

export type AudienceEligibility = {
  eligible: boolean
  reason: string | null
  identifier: string | null
}

export function resolveRecipientIdentifier(
  contact: { celular: string | null; telefono: string | null },
  channel: MarketingChannel,
  conversationThreadId?: string | null
): string | null {
  if (channel === 'WHATSAPP') {
    return normalizeWhatsAppRecipient(contact.celular || contact.telefono) || null
  }
  return normalizeString(conversationThreadId) || null
}

type ContactRow = {
  id: string
  nombre: string
  apellido: string | null
  celular: string | null
  telefono: string | null
  status: string
  ownerUserId: string | null
  empresaNombre: string | null
  ciudad: string | null
}

export type AudiencePreview = {
  total: number
  eligible: number
  excluded: number
  exclusionReasons: Record<string, number>
  eligibleSample: Array<{ contactId: string; nombre: string; identifier: string }>
}

export async function previewAudience(args: {
  client: MarketingAudienceClient
  empresaId: string
  accountId?: string | null
  channel: MarketingChannel
  design: CampaignMessageDesign
  filters: AudienceFilters
}): Promise<AudiencePreview> {
  const where: Prisma.CrmContactWhereInput = { ...buildAudienceWhere(args.filters), empresaId: args.empresaId }
  const preview: AudiencePreview = {
    total: 0,
    eligible: 0,
    excluded: 0,
    exclusionReasons: {},
    eligibleSample: [],
  }

  let cursor: string | null = null
  let scanned = 0

  while (scanned < PREVIEW_SCAN_LIMIT) {
    const page: ContactRow[] = await args.client.crmContact.findMany({
      where,
      orderBy: { id: 'asc' },
      take: AUDIENCE_PAGE_SIZE,
      ...(cursor ? { skip: 1, cursor: { id: cursor } } : {}),
      select: {
        id: true,
        nombre: true,
        apellido: true,
        celular: true,
        telefono: true,
        status: true,
        ownerUserId: true,
        empresaNombre: true,
        ciudad: true,
      },
    })

    if (!page.length) break
    scanned += page.length
    preview.total += page.length
    cursor = page[page.length - 1].id

    const eligibility = await resolvePageEligibility({
      client: args.client,
      empresaId: args.empresaId,
      accountId: args.accountId ?? null,
      channel: args.channel,
      design: args.design,
      contacts: page,
    })

    for (const result of eligibility) {
      if (result.eligible) {
        preview.eligible += 1
        if (preview.eligibleSample.length < 20) {
          preview.eligibleSample.push({ contactId: result.contactId, nombre: result.nombre, identifier: result.identifier! })
        }
      } else {
        preview.excluded += 1
        const reason = result.reason ?? 'Motivo no especificado'
        preview.exclusionReasons[reason] = (preview.exclusionReasons[reason] ?? 0) + 1
      }
    }

    if (page.length < AUDIENCE_PAGE_SIZE) break
  }

  return preview
}

type EligibilityResult = {
  contactId: string
  nombre: string
  identifier: string | null
  eligible: boolean
  reason: string | null
}

async function resolvePageEligibility(args: {
  client: MarketingAudienceClient
  empresaId: string
  accountId: string | null
  channel: MarketingChannel
  design: CampaignMessageDesign
  contacts: ContactRow[]
}): Promise<EligibilityResult[]> {
  const ids = args.contacts.map((c) => c.id)
  const consentChannel = marketingChannelToConsentChannel(args.channel)

  const [consents, suppressions, threads] = await Promise.all([
    args.client.crmContactConsent.findMany({
      where: { contactId: { in: ids }, channel: consentChannel },
      select: { contactId: true, status: true },
    }),
    args.client.marketingSuppression.findMany({
      where: { empresaId: args.empresaId, contactId: { in: ids }, channel: args.channel },
      select: { contactId: true },
    }),
    args.accountId
      ? args.client.crmConversation.findMany({
          where: {
            empresaId: args.empresaId,
            channelConnectionId: args.accountId,
            contactId: { in: ids, not: null },
            externalThreadId: { not: null },
          },
          select: { contactId: true, externalThreadId: true, lastMessageAt: true },
          orderBy: { lastMessageAt: 'desc' },
        })
      : Promise.resolve([]),
  ])

  const consentByContact = new Map(consents.map((c) => [c.contactId, c.status]))
  const suppressed = new Set(suppressions.map((s) => s.contactId))
  const threadByContact = new Map<string, { externalThreadId: string | null; lastMessageAt: Date }>()
  for (const thread of threads) {
    if (!thread.contactId) continue
    if (!threadByContact.has(thread.contactId)) {
      threadByContact.set(thread.contactId, { externalThreadId: thread.externalThreadId, lastMessageAt: thread.lastMessageAt })
    }
  }

  return args.contacts.map((contact) => {
    const thread = threadByContact.get(contact.id)
    const identifier = resolveRecipientIdentifier(contact, args.channel, thread?.externalThreadId)

    if (contact.status === 'DO_NOT_CONTACT') {
      return { contactId: contact.id, nombre: contact.nombre, identifier, eligible: false, reason: 'Contacto marcado como no contactar' }
    }
    if (!identifier) {
      return {
        contactId: contact.id,
        nombre: contact.nombre,
        identifier,
        eligible: false,
        reason: args.channel === 'WHATSAPP' ? 'Sin teléfono válido' : 'Sin interacción previa en el canal',
      }
    }
    if (suppressed.has(contact.id)) {
      return { contactId: contact.id, nombre: contact.nombre, identifier, eligible: false, reason: 'Suprimido (opt-out)' }
    }

    const consent = consentByContact.get(contact.id)
    if (consent === 'REVOKED') {
      return { contactId: contact.id, nombre: contact.nombre, identifier, eligible: false, reason: 'Consentimiento revocado' }
    }

    if (args.channel === 'WHATSAPP') {
      if (args.design.kind === 'TEMPLATE' && consent !== 'GRANTED') {
        return { contactId: contact.id, nombre: contact.nombre, identifier, eligible: false, reason: 'Sin consentimiento explícito' }
      }
      if (args.design.kind === 'SESSION') {
        const withinWindow = thread ? Date.now() - thread.lastMessageAt.getTime() < 24 * 60 * 60 * 1000 : false
        if (consent !== 'GRANTED' && !withinWindow) {
          return { contactId: contact.id, nombre: contact.nombre, identifier, eligible: false, reason: 'Fuera de la ventana de 24h sin consentimiento' }
        }
      }
    } else if (consent !== 'GRANTED') {
      return { contactId: contact.id, nombre: contact.nombre, identifier, eligible: false, reason: 'Sin consentimiento explícito' }
    }

    return { contactId: contact.id, nombre: contact.nombre, identifier, eligible: true, reason: null }
  })
}

/**
 * Congela la audiencia de la campaña: crea los destinatarios (status PENDING)
 * a partir de la fotografía actual de contactos elegibles y guarda el snapshot.
 * Idempotente por `@@unique([campaignId, contactId])` con `createMany skipDuplicates`.
 */
export async function snapshotAudience(args: {
  client: MarketingAudienceClient
  empresaId: string
  campaignId: string
  accountId?: string | null
  channel: MarketingChannel
  design: CampaignMessageDesign
  filters: AudienceFilters
}): Promise<{ totalContacts: number; eligibleContacts: number; excludedContacts: number }> {
  const where: Prisma.CrmContactWhereInput = { ...buildAudienceWhere(args.filters), empresaId: args.empresaId }
  let totalContacts = 0
  let eligibleContacts = 0
  let excludedContacts = 0

  let cursor: string | null = null
  let done = false

  while (!done) {
    const page: ContactRow[] = await args.client.crmContact.findMany({
      where,
      orderBy: { id: 'asc' },
      take: AUDIENCE_PAGE_SIZE,
      ...(cursor ? { skip: 1, cursor: { id: cursor } } : {}),
      select: {
        id: true,
        nombre: true,
        apellido: true,
        celular: true,
        telefono: true,
        status: true,
        ownerUserId: true,
        empresaNombre: true,
        ciudad: true,
      },
    })

    if (!page.length) break
    totalContacts += page.length
    cursor = page[page.length - 1].id

    const eligibility = await resolvePageEligibility({
      client: args.client,
      empresaId: args.empresaId,
      accountId: args.accountId ?? null,
      channel: args.channel,
      design: args.design,
      contacts: page,
    })

    const eligible = eligibility.filter((item) => item.eligible)
    eligibleContacts += eligible.length
    excludedContacts += eligibility.length - eligible.length

    if (eligible.length) {
      await args.client.marketingCampaignRecipient.createMany({
        data: eligible.map((item) => ({
          empresaId: args.empresaId,
          campaignId: args.campaignId,
          contactId: item.contactId,
          channel: args.channel,
          recipientIdentifier: item.identifier!,
          status: 'PENDING',
        })),
        skipDuplicates: true,
      })
    }

    if (page.length < AUDIENCE_PAGE_SIZE) done = true
  }

  await args.client.marketingCampaignAudience.upsert({
    where: { campaignId: args.campaignId },
    create: {
      campaignId: args.campaignId,
      filtersJson: args.filters as Prisma.InputJsonValue,
      totalContacts,
      eligibleContacts,
      excludedContacts,
      snapshotAt: new Date(),
    },
    update: {
      filtersJson: args.filters as Prisma.InputJsonValue,
      totalContacts,
      eligibleContacts,
      excludedContacts,
      snapshotAt: new Date(),
    },
  })

  return { totalContacts, eligibleContacts, excludedContacts }
}



