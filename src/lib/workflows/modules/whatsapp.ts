import type { CrmChannelConnectionStatus, CrmChannelProvider } from '@prisma/client'
import { prisma } from '@/lib/prisma'
import { getWhatsAppDispatchConfig, normalizeWhatsAppRecipient } from '@/lib/crm-whatsapp'
import { normalizePhoneForMatching } from '@/lib/crm-contact-identity'
import { getContactConsent, isContactSuppressed } from '@/lib/marketing/consent'
import { sendCampaignMessage, type CampaignChannelRow } from '@/lib/marketing/adapters'
import type { CampaignMessageDesign } from '@/lib/marketing/types'
import {
  buildUsageMeters,
  checkOutboundQuota,
  formatViolation,
  recordOutboundUsageEvent,
  releaseOutboundQuota,
  resolveMessagingQuota,
} from '@/lib/messaging-quota'
import { registerOperation, makeFieldPicker, type WorkflowOperationContext } from '@/lib/workflows/modules/registry'

/**
 * Módulo `whatsapp` (F2/F6, Anexo A.3). Envío 1:1 transaccional (P12,
 * `CAPTACION.CHANNELS.EXECUTE`) por el mismo camino que las campañas (D6):
 * `sendCampaignMessage` + consentimiento/supresión (`marketing/consent.ts`) +
 * cuota (`messaging-quota.ts`) + plantilla `APPROVED` (`marketing/templates.ts`).
 *
 * Política de consentimiento (`requireConsent`, por defecto `false`):
 * - Si el número destino corresponde a un `CrmContact` de la empresa, siempre se
 *   validan consentimiento y supresión (`CONSENT_MISSING` si no está vigente).
 * - Si no existe contacto CRM, `requireConsent=false` permite el envío
 *   transaccional 1:1; `requireConsent=true` lo bloquea con `CONSENT_MISSING`.
 */

const WHATSAPP_CONSENT_CHANNEL = 'WHATSAPP' as const

type WhatsAppChannelRow = CampaignChannelRow & { sedeId: string | null; updatedAt: Date }

const CHANNEL_SELECT = {
  id: true,
  empresaId: true,
  provider: true,
  externalAccountId: true,
  externalPageId: true,
  externalPhoneNumberId: true,
  settingsJson: true,
  sedeId: true,
  updatedAt: true,
} as const

function channelConfigEnabled(channel: WhatsAppChannelRow): boolean {
  return getWhatsAppDispatchConfig(channel).enabled
}

function booleanField(value: string | null): boolean {
  return (value ?? '').trim().toLowerCase() === 'true'
}

/** Canal de WhatsApp habilitado: el indicado en el nodo o el primero activo de la empresa. */
async function resolveWhatsAppChannel(
  ctx: WorkflowOperationContext,
  channelId: string | null,
): Promise<WhatsAppChannelRow> {
  const baseWhere = {
    empresaId: ctx.empresaId,
    provider: { in: ['WHATSAPP_CLOUD', 'WHATSAPP_SANDBOX'] as CrmChannelProvider[] },
    status: { in: ['TESTING', 'ACTIVE'] as CrmChannelConnectionStatus[] },
  }

  if (channelId) {
    const channel = await prisma.crmChannelConnection.findFirst({
      where: { ...baseWhere, id: channelId },
      select: CHANNEL_SELECT,
    })
    if (!channel) {
      throw new Error('CHANNEL_NOT_FOUND: el canal de WhatsApp indicado no está disponible')
    }
    if (!channelConfigEnabled(channel)) {
      throw new Error('CHANNEL_DISABLED: el canal de WhatsApp indicado no está habilitado para despacho')
    }
    return channel
  }

  const channels = await prisma.crmChannelConnection.findMany({
    where: baseWhere,
    orderBy: [{ updatedAt: 'desc' }],
    select: CHANNEL_SELECT,
  })

  const enabled = channels.filter(channelConfigEnabled)
  const channel = (ctx.sedeId ? enabled.find((item) => item.sedeId === ctx.sedeId) : null) ?? enabled[0] ?? null
  if (!channel) throw new Error('No hay canal de WhatsApp activo para enviar el mensaje')
  return channel
}

/** Valida consentimiento y supresión del contacto CRM asociado al número (D6). */
async function assertWhatsAppConsent(args: {
  ctx: WorkflowOperationContext
  to: string
  requireConsent: boolean
}): Promise<void> {
  const phone = normalizePhoneForMatching(args.to)
  const contact = phone
    ? await prisma.crmContact.findFirst({
        where: { empresaId: args.ctx.empresaId, phoneNormalized: phone },
        select: { id: true },
      })
    : null

  if (!contact) {
    if (args.requireConsent) {
      throw new Error('CONSENT_MISSING: no existe un contacto CRM con consentimiento para el número destino')
    }
    return
  }

  const suppressed = await isContactSuppressed({
    client: prisma,
    empresaId: args.ctx.empresaId,
    contactId: contact.id,
    channel: WHATSAPP_CONSENT_CHANNEL,
  })
  if (suppressed) {
    throw new Error('CONSENT_MISSING: el contacto está en la lista de supresión de WhatsApp')
  }

  const consent = await getContactConsent({
    client: prisma,
    contactId: contact.id,
    channel: WHATSAPP_CONSENT_CHANNEL,
  })
  if (consent?.status !== 'GRANTED') {
    throw new Error('CONSENT_MISSING: el contacto no tiene consentimiento vigente para WhatsApp')
  }
}

/** Cuota + envío por el adaptador de campañas + registro de uso (D6). */
async function dispatchWhatsApp(args: {
  ctx: WorkflowOperationContext
  channel: WhatsAppChannelRow
  to: string
  bodyText: string
  design: CampaignMessageDesign
}): Promise<{ messageId: string | null; status: string; quotaRemaining: number | null }> {
  const { ctx, channel, to, bodyText, design } = args

  const quotaCheck = await checkOutboundQuota({
    empresaId: ctx.empresaId,
    channelConnectionId: channel.id,
    provider: channel.provider,
    settingsJson: channel.settingsJson,
  })
  if (!quotaCheck.allowed) {
    throw new Error(
      `QUOTA_EXCEEDED: ${quotaCheck.violation ? formatViolation(quotaCheck.violation) : 'Límite de mensajería alcanzado'}`,
    )
  }

  try {
    const result = await sendCampaignMessage({ channel, recipient: to, bodyText, design })
    await recordOutboundUsageEvent({
      empresaId: ctx.empresaId,
      channelConnectionId: channel.id,
      provider: channel.provider,
      status: result.providerMessageId ? 'SENT' : 'FAILED',
      providerMessageId: result.providerMessageId,
    })

    const quota = await resolveMessagingQuota({
      empresaId: ctx.empresaId,
      channelConnectionId: channel.id,
      provider: channel.provider,
      settingsJson: channel.settingsJson,
    })
    const meters = buildUsageMeters(quota, quotaCheck.usage)
    const quotaRemaining = meters.length > 0 ? Math.min(...meters.map((meter) => meter.remaining)) : null

    return {
      messageId: result.providerMessageId,
      status: result.providerMessageId ? 'SENT' : 'FAILED',
      quotaRemaining,
    }
  } catch {
    await releaseOutboundQuota({ empresaId: ctx.empresaId, channelConnectionId: channel.id, provider: channel.provider })
    throw new Error('No se pudo enviar el mensaje por WhatsApp')
  }
}

registerOperation({
  key: 'whatsapp.text.send',
  legacyKeys: ['send_whatsapp'],
  category: 'whatsapp',
  label: 'Enviar WhatsApp',
  capability: { domain: 'CAPTACION', subdomain: 'CHANNELS', action: 'EXECUTE' },
  requiredModules: ['CRM', 'NOTIFICACIONES'],
  sideEffects: 'send',
  idempotency: { strategy: 'run-node' },
  fields: [
    { key: 'to', label: 'Teléfono', placeholder: '{{telefono}}', required: true },
    { key: 'message', label: 'Mensaje', multiline: true, placeholder: '{{mensaje}}' },
    { key: 'channelId', label: 'Canal de WhatsApp (ID, opcional)' },
    { key: 'requireConsent', label: 'Exigir contacto con consentimiento', type: 'boolean', placeholder: 'false' },
  ],
  outputKeys: ['messageId', 'status', 'quotaRemaining'],
  handler: async (ctx) => {
    const pick = makeFieldPicker(ctx.fields, ctx.interpolate)
    const to = normalizeWhatsAppRecipient(pick('to', '') || '')
    if (!to) throw new Error('Falta el teléfono (to)')

    const channel = await resolveWhatsAppChannel(ctx, pick('channelId'))
    await assertWhatsAppConsent({ ctx, to, requireConsent: booleanField(pick('requireConsent')) })

    const bodyText = pick('message', '{{mensaje}}') || ''
    const result = await dispatchWhatsApp({
      ctx,
      channel,
      to,
      bodyText,
      design: { kind: 'SESSION', text: bodyText },
    })

    return { messageId: result.messageId, status: result.status, quotaRemaining: result.quotaRemaining }
  },
})

function parseTemplateComponents(value: string | null): Array<Record<string, unknown>> | null {
  if (!value) return null
  try {
    const parsed: unknown = JSON.parse(value)
    return Array.isArray(parsed) ? (parsed as Array<Record<string, unknown>>) : null
  } catch {
    throw new Error('TEMPLATE_COMPONENTS_INVALID: los componentes de la plantilla no son un JSON válido')
  }
}

/** Resuelve una plantilla `APPROVED` de la empresa (D6) para el canal seleccionado. */
async function resolveApprovedTemplate(args: {
  ctx: WorkflowOperationContext
  channel: WhatsAppChannelRow
  templateName: string
  language: string
}) {
  const template = await prisma.marketingMessageTemplate.findFirst({
    where: {
      empresaId: args.ctx.empresaId,
      channel: 'WHATSAPP',
      status: 'APPROVED',
      name: args.templateName,
      language: args.language,
      OR: [{ accountId: args.channel.id }, { accountId: null }],
    },
    orderBy: { updatedAt: 'desc' },
    select: { id: true, name: true, language: true },
  })
  if (!template) {
    throw new Error(
      `TEMPLATE_NOT_APPROVED: la plantilla "${args.templateName}" (${args.language}) no está aprobada para la empresa`,
    )
  }
  return template
}

registerOperation({
  key: 'whatsapp.template.send',
  legacyKeys: [],
  category: 'whatsapp',
  label: 'Enviar plantilla de WhatsApp',
  capability: { domain: 'CAPTACION', subdomain: 'CHANNELS', action: 'EXECUTE' },
  requiredModules: ['CRM', 'NOTIFICACIONES'],
  sideEffects: 'send',
  idempotency: { strategy: 'business-key', keys: ['templateName', 'to', 'runId'] },
  fields: [
    { key: 'to', label: 'Teléfono', placeholder: '{{telefono}}', required: true },
    { key: 'templateName', label: 'Plantilla aprobada', placeholder: 'aviso_cotizacion', required: true },
    { key: 'templateLanguage', label: 'Idioma de la plantilla', placeholder: 'es' },
    { key: 'templateComponents', label: 'Componentes (JSON)', multiline: true, type: 'json' },
    { key: 'channelId', label: 'Canal de WhatsApp (ID, opcional)' },
    { key: 'requireConsent', label: 'Exigir contacto con consentimiento', type: 'boolean', placeholder: 'false' },
  ],
  outputKeys: ['messageId', 'templateName', 'status'],
  handler: async (ctx) => {
    const pick = makeFieldPicker(ctx.fields, ctx.interpolate)
    const to = normalizeWhatsAppRecipient(pick('to', '') || '')
    if (!to) throw new Error('Falta el teléfono (to)')
    const templateName = pick('templateName')
    if (!templateName) throw new Error('Falta la plantilla (templateName)')
    const language = pick('templateLanguage') ?? 'es'

    const channel = await resolveWhatsAppChannel(ctx, pick('channelId'))
    await assertWhatsAppConsent({ ctx, to, requireConsent: booleanField(pick('requireConsent')) })
    const template = await resolveApprovedTemplate({ ctx, channel, templateName, language })

    const result = await dispatchWhatsApp({
      ctx,
      channel,
      to,
      bodyText: '',
      design: {
        kind: 'TEMPLATE',
        templateName: template.name,
        templateLanguage: template.language,
        templateComponents: parseTemplateComponents(pick('templateComponents')),
      },
    })

    return { messageId: result.messageId, templateName: template.name, status: result.status }
  },
})

registerOperation({
  key: 'whatsapp.document.send',
  legacyKeys: [],
  category: 'whatsapp',
  label: 'Enviar documento por WhatsApp',
  capability: { domain: 'CAPTACION', subdomain: 'CHANNELS', action: 'EXECUTE' },
  requiredModules: ['CRM', 'NOTIFICACIONES'],
  sideEffects: 'send',
  idempotency: { strategy: 'business-key', keys: ['documentUrl', 'to', 'runId'] },
  fields: [
    { key: 'to', label: 'Teléfono', placeholder: '{{telefono}}', required: true },
    { key: 'documentUrl', label: 'URL del documento', placeholder: 'https://…', required: true },
    { key: 'caption', label: 'Mensaje adjunto', placeholder: '{{mensaje}}' },
    { key: 'channelId', label: 'Canal de WhatsApp (ID, opcional)' },
    { key: 'requireConsent', label: 'Exigir contacto con consentimiento', type: 'boolean', placeholder: 'false' },
  ],
  outputKeys: ['messageId', 'status'],
  handler: async (ctx) => {
    const pick = makeFieldPicker(ctx.fields, ctx.interpolate)
    const to = normalizeWhatsAppRecipient(pick('to', '') || '')
    if (!to) throw new Error('Falta el teléfono (to)')
    const documentUrl = pick('documentUrl')
    if (!documentUrl) throw new Error('Falta la URL del documento (documentUrl)')

    const channel = await resolveWhatsAppChannel(ctx, pick('channelId'))
    await assertWhatsAppConsent({ ctx, to, requireConsent: booleanField(pick('requireConsent')) })

    const caption = pick('caption')
    const result = await dispatchWhatsApp({
      ctx,
      channel,
      to,
      bodyText: caption ?? '',
      design: {
        kind: 'SESSION',
        text: caption,
        media: { type: 'DOCUMENT', url: documentUrl, caption },
      },
    })

    return { messageId: result.messageId, status: result.status }
  },
})
