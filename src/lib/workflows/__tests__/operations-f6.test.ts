import { describe, it, expect, vi, beforeEach } from 'vitest'

const mocks = vi.hoisted(() => ({
  sendEmail: vi.fn(),
  sendCampaignMessage: vi.fn(),
  getContactConsent: vi.fn(),
  isContactSuppressed: vi.fn(),
  checkOutboundQuota: vi.fn(),
  recordOutboundUsageEvent: vi.fn(),
  releaseOutboundQuota: vi.fn(),
  resolveMessagingQuota: vi.fn(),
  buildUsageMeters: vi.fn(),
  formatViolation: vi.fn(),
  upsertLeadFromInbound: vi.fn(),
  findMatchingLead: vi.fn(),
  prisma: {
    crmChannelConnection: { findFirst: vi.fn(), findMany: vi.fn() },
    crmContact: { findFirst: vi.fn() },
    marketingMessageTemplate: { findFirst: vi.fn() },
    workflowRun: { findUnique: vi.fn() },
    user: { findMany: vi.fn() },
    notification: { create: vi.fn() },
  },
}))

vi.mock('@/lib/prisma', () => ({ prisma: mocks.prisma }))
vi.mock('@/lib/crm', () => ({
  normalizeString: (value: unknown) => (typeof value === 'string' ? value.trim() : ''),
  parseOpportunityStage: (value: unknown) => (typeof value === 'string' && value.trim() ? value.trim() : null),
  parseLeadSource: vi.fn(),
  parseLeadStatus: vi.fn(),
  parseActivityType: vi.fn(),
  parseTaskStatus: vi.fn(),
  parseTaskPriority: vi.fn(),
}))
vi.mock('@/lib/plan-limits', () => ({ checkPlanLimit: vi.fn() }))
vi.mock('@/lib/crm-lead-capture', () => ({
  upsertLeadFromInbound: (...args: unknown[]) => mocks.upsertLeadFromInbound(...args),
  findMatchingLead: (...args: unknown[]) => mocks.findMatchingLead(...args),
}))
vi.mock('@/lib/email', () => ({ sendEmail: (...args: unknown[]) => mocks.sendEmail(...args) }))
vi.mock('@/lib/email-template', () => ({
  renderEmail: vi.fn((args: { title: string }) => `<html><body>${args.title}</body></html>`),
}))
vi.mock('@/lib/crm-contact-identity', () => ({
  normalizePhoneForMatching: (value: string | null | undefined) => String(value ?? '').replace(/\D/g, ''),
}))
vi.mock('@/lib/crm-whatsapp', () => ({
  getWhatsAppDispatchConfig: vi.fn(() => ({ enabled: true })),
  normalizeWhatsAppRecipient: vi.fn((value: string) => value),
  sendWhatsAppTextMessage: vi.fn(),
}))
vi.mock('@/lib/marketing/adapters', () => ({
  sendCampaignMessage: (...args: unknown[]) => mocks.sendCampaignMessage(...args),
}))
vi.mock('@/lib/marketing/consent', () => ({
  getContactConsent: (...args: unknown[]) => mocks.getContactConsent(...args),
  isContactSuppressed: (...args: unknown[]) => mocks.isContactSuppressed(...args),
}))
vi.mock('@/lib/messaging-quota', () => ({
  buildUsageMeters: (...args: unknown[]) => mocks.buildUsageMeters(...args),
  checkOutboundQuota: (...args: unknown[]) => mocks.checkOutboundQuota(...args),
  formatViolation: (...args: unknown[]) => mocks.formatViolation(...args),
  recordOutboundUsageEvent: (...args: unknown[]) => mocks.recordOutboundUsageEvent(...args),
  releaseOutboundQuota: (...args: unknown[]) => mocks.releaseOutboundQuota(...args),
  resolveMessagingQuota: (...args: unknown[]) => mocks.resolveMessagingQuota(...args),
}))

import { getOperationByKey, type WorkflowOperationContext } from '@/lib/workflows/modules'

function makeCtx(overrides: Partial<WorkflowOperationContext> = {}): WorkflowOperationContext {
  return {
    empresaId: 'emp-1',
    sedeId: 'sede-1',
    runId: 'run-1',
    nodeId: 'node-1',
    fields: {},
    interpolate: (template) => template.replace(/\{\{[^}]+\}\}/g, ''),
    requireDataOwner: vi.fn(async () => 'user-1'),
    requireUserInEmpresaSede: vi.fn(async () => {}),
    setVariable: vi.fn(() => true),
    ...overrides,
  }
}

async function run(key: string, ctx: WorkflowOperationContext) {
  const operation = getOperationByKey(key)
  if (!operation) throw new Error(`operación no registrada: ${key}`)
  return operation.handler(ctx)
}

const channelRow = {
  id: 'chan-1',
  empresaId: 'emp-1',
  provider: 'WHATSAPP_CLOUD',
  externalAccountId: null,
  externalPageId: null,
  externalPhoneNumberId: '123',
  settingsJson: null,
  sedeId: 'sede-1',
  updatedAt: new Date('2026-01-01T00:00:00.000Z'),
}

function mockQuotaAllowed() {
  mocks.checkOutboundQuota.mockResolvedValue({
    allowed: true,
    violation: null,
    usage: { perChannelDaily: 1, perChannelMonthly: 1, perEmpresaDaily: 1, perEmpresaMonthly: 1 },
  })
  mocks.resolveMessagingQuota.mockResolvedValue({
    perChannelDaily: 100,
    perChannelMonthly: null,
    perEmpresaDaily: null,
    perEmpresaMonthly: null,
    timezone: 'America/Bogota',
    warningPct: 70,
    criticalPct: 85,
    blockPct: 100,
    overagePolicy: 'BLOCK',
  })
  mocks.buildUsageMeters.mockReturnValue([
    { key: 'perChannelDaily', label: 'Canal · diario', limit: 100, used: 1, remaining: 99, percentage: 1 },
  ])
  mocks.formatViolation.mockReturnValue('Cuota diaria agotada')
}

describe('email.send_template (F6)', () => {
  beforeEach(() => vi.clearAllMocks())

  it('compone con renderEmail y devuelve messageId/templateId/status', async () => {
    mocks.sendEmail.mockResolvedValue({ ok: true, id: 'msg-1' })
    const result = await run(
      'email.send_template',
      makeCtx({ fields: { to: 'ana@example.com', subject: 'Hola', title: 'Bienvenida', templateId: 'bienvenida' } }),
    )
    expect(mocks.sendEmail).toHaveBeenCalledWith(expect.objectContaining({ to: 'ana@example.com', subject: 'Hola' }))
    expect(result).toEqual({ messageId: 'msg-1', templateId: 'bienvenida', status: 'SENT' })
  })

  it('exige destinatario y asunto', async () => {
    await expect(run('email.send_template', makeCtx({ fields: { subject: 'Hola' } }))).rejects.toThrow(/to\)/)
    await expect(run('email.send_template', makeCtx({ fields: { to: 'ana@example.com' } }))).rejects.toThrow(/subject\)/)
    expect(mocks.sendEmail).not.toHaveBeenCalled()
  })

  it('propaga el error de envío', async () => {
    mocks.sendEmail.mockResolvedValue({ ok: false, status: 500, error: 'RESEND caído' })
    await expect(
      run('email.send_template', makeCtx({ fields: { to: 'ana@example.com', subject: 'Hola' } })),
    ).rejects.toThrow(/RESEND caído/)
  })
})

describe('notifications.owner.send (F6)', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mocks.prisma.notification.create.mockReset()
  })

  it('notifica al creador y a los administradores válidos de la empresa', async () => {
    mocks.prisma.workflowRun.findUnique.mockResolvedValue({ workflow: { createdById: 'creator-1' } })
    mocks.prisma.user.findMany.mockResolvedValue([{ id: 'admin-1' }, { id: 'admin-2' }])
    mocks.prisma.notification.create
      .mockResolvedValueOnce({ id: 'not-1' })
      .mockResolvedValueOnce({ id: 'not-2' })
      .mockResolvedValueOnce({ id: 'not-3' })

    const requireUserInEmpresaSede = vi.fn(async (userId: string) => {
      if (userId === 'creator-1') throw new Error('USER_OUT_OF_SEDE')
    })

    const result = await run(
      'notifications.owner.send',
      makeCtx({
        fields: { title: 'Alerta', body: 'Algo pasó' },
        requireUserInEmpresaSede: requireUserInEmpresaSede as WorkflowOperationContext['requireUserInEmpresaSede'],
      }),
    )

    expect(result).toEqual({ notificationIds: ['not-1', 'not-2'], recipientsCount: 2 })
    expect(mocks.prisma.notification.create).toHaveBeenCalledTimes(2)
  })

  it('omite administradores cuando includeAdmins=false', async () => {
    mocks.prisma.workflowRun.findUnique.mockResolvedValue({ workflow: { createdById: 'creator-1' } })
    mocks.prisma.notification.create.mockResolvedValue({ id: 'not-1' })

    const result = await run('notifications.owner.send', makeCtx({ fields: { title: 'T', includeAdmins: 'false' } }))
    expect(mocks.prisma.user.findMany).not.toHaveBeenCalled()
    expect(result).toEqual({ notificationIds: ['not-1'], recipientsCount: 1 })
  })

  it('falla con NO_RECIPIENTS si nadie es válido', async () => {
    mocks.prisma.workflowRun.findUnique.mockResolvedValue({ workflow: { createdById: 'creator-1' } })
    mocks.prisma.user.findMany.mockResolvedValue([])
    const requireUserInEmpresaSede = vi.fn(async () => {
      throw new Error('USER_INVALID')
    })

    await expect(
      run(
        'notifications.owner.send',
        makeCtx({
          requireUserInEmpresaSede: requireUserInEmpresaSede as WorkflowOperationContext['requireUserInEmpresaSede'],
        }),
      ),
    ).rejects.toThrow(/NO_RECIPIENTS/)
    expect(mocks.prisma.notification.create).not.toHaveBeenCalled()
  })
})


describe('WhatsApp D6: texto, plantilla y documento (F6)', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mocks.prisma.crmChannelConnection.findMany.mockResolvedValue([channelRow])
    mocks.prisma.crmChannelConnection.findFirst.mockResolvedValue(channelRow)
    mocks.prisma.crmContact.findFirst.mockResolvedValue(null)
    mocks.sendCampaignMessage.mockResolvedValue({ providerMessageId: 'wamid-1', payloadJson: {} })
    mockQuotaAllowed()
  })

  it('whatsapp.text.send falla si el teléfono está vacío', async () => {
    await expect(run('whatsapp.text.send', makeCtx({ fields: { to: '' } }))).rejects.toThrow(/Falta el teléfono/)
    expect(mocks.sendCampaignMessage).not.toHaveBeenCalled()
  })

  it('whatsapp.text.send envía por sendCampaignMessage con design SESSION y reporta cuota restante', async () => {
    const result = await run(
      'whatsapp.text.send',
      makeCtx({ fields: { to: '3001112233', message: 'Hola' } }),
    )

    expect(mocks.sendCampaignMessage).toHaveBeenCalledWith(
      expect.objectContaining({
        recipient: '3001112233',
        bodyText: 'Hola',
        design: { kind: 'SESSION', text: 'Hola' },
      }),
    )
    expect(result).toEqual({ messageId: 'wamid-1', status: 'SENT', quotaRemaining: 99 })
  })

  it('whatsapp.text.send bloquea si el contacto CRM está suprimido', async () => {
    mocks.prisma.crmContact.findFirst.mockResolvedValue({ id: 'contact-1' })
    mocks.isContactSuppressed.mockResolvedValue(true)

    await expect(
      run('whatsapp.text.send', makeCtx({ fields: { to: '3001112233', message: 'Hola' } })),
    ).rejects.toThrow(/CONSENT_MISSING/)
    expect(mocks.sendCampaignMessage).not.toHaveBeenCalled()
  })

  it('whatsapp.text.send bloquea si el contacto no tiene consentimiento GRANTED', async () => {
    mocks.prisma.crmContact.findFirst.mockResolvedValue({ id: 'contact-1' })
    mocks.isContactSuppressed.mockResolvedValue(false)
    mocks.getContactConsent.mockResolvedValue({ status: 'REVOKED' })

    await expect(
      run('whatsapp.text.send', makeCtx({ fields: { to: '3001112233', message: 'Hola' } })),
    ).rejects.toThrow(/CONSENT_MISSING/)
    expect(mocks.sendCampaignMessage).not.toHaveBeenCalled()
  })

  it('whatsapp.text.send con requireConsent=true exige contacto cuando el número no existe en CRM', async () => {
    await expect(
      run('whatsapp.text.send', makeCtx({ fields: { to: '3001112233', message: 'Hola', requireConsent: 'true' } })),
    ).rejects.toThrow(/CONSENT_MISSING/)
    expect(mocks.sendCampaignMessage).not.toHaveBeenCalled()
  })

  it('whatsapp.text.send falla con QUOTA_EXCEEDED sin enviar cuando la cuota está agotada', async () => {
    mocks.checkOutboundQuota.mockResolvedValue({
      allowed: false,
      violation: { scope: 'CHANNEL', window: 'DAILY', limit: 10, used: 10 },
      usage: { perChannelDaily: 10, perChannelMonthly: 10, perEmpresaDaily: 10, perEmpresaMonthly: 10 },
    })

    await expect(
      run('whatsapp.text.send', makeCtx({ fields: { to: '3001112233', message: 'Hola' } })),
    ).rejects.toThrow(/QUOTA_EXCEEDED/)
    expect(mocks.sendCampaignMessage).not.toHaveBeenCalled()
  })

  it('whatsapp.template.send exige plantilla APPROVED', async () => {
    mocks.prisma.marketingMessageTemplate.findFirst.mockResolvedValue(null)

    await expect(
      run('whatsapp.template.send', makeCtx({ fields: { to: '3001112233', templateName: 'aviso' } })),
    ).rejects.toThrow(/TEMPLATE_NOT_APPROVED/)
    expect(mocks.sendCampaignMessage).not.toHaveBeenCalled()
  })

  it('whatsapp.template.send envía la plantilla aprobada con design TEMPLATE', async () => {
    mocks.prisma.marketingMessageTemplate.findFirst.mockResolvedValue({
      id: 'tpl-1',
      name: 'aviso_cotizacion',
      language: 'es',
    })

    const result = await run(
      'whatsapp.template.send',
      makeCtx({ fields: { to: '3001112233', templateName: 'aviso_cotizacion', templateLanguage: 'es' } }),
    )

    expect(mocks.sendCampaignMessage).toHaveBeenCalledWith(
      expect.objectContaining({
        design: expect.objectContaining({ kind: 'TEMPLATE', templateName: 'aviso_cotizacion', templateLanguage: 'es' }),
      }),
    )
    expect(result).toEqual({ messageId: 'wamid-1', templateName: 'aviso_cotizacion', status: 'SENT' })
  })

  it('whatsapp.document.send envía el documento como media DOCUMENT', async () => {
    const result = await run(
      'whatsapp.document.send',
      makeCtx({
        fields: { to: '3001112233', documentUrl: 'https://cdn.example.com/cot.pdf', caption: 'Adjunto' },
      }),
    )

    expect(mocks.sendCampaignMessage).toHaveBeenCalledWith(
      expect.objectContaining({
        design: expect.objectContaining({
          kind: 'SESSION',
          media: { type: 'DOCUMENT', url: 'https://cdn.example.com/cot.pdf', caption: 'Adjunto' },
        }),
      }),
    )
    expect(result).toEqual({ messageId: 'wamid-1', status: 'SENT' })
  })

  it('libera la cuota y reporta error genérico si el proveedor falla', async () => {
    mocks.sendCampaignMessage.mockRejectedValue(new Error('#131047 fuera de ventana'))

    await expect(
      run('whatsapp.text.send', makeCtx({ fields: { to: '3001112233', message: 'Hola' } })),
    ).rejects.toThrow(/No se pudo enviar el mensaje por WhatsApp/)
    expect(mocks.releaseOutboundQuota).toHaveBeenCalledTimes(1)
  })
})


describe('crm.lead.create · dedupeMode (F6)', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mocks.upsertLeadFromInbound.mockResolvedValue({ lead: { id: 'lead-1' }, isFirstTouch: true, dedupe: null })
  })

  function dedupeArg(): unknown {
    const call = mocks.upsertLeadFromInbound.mock.calls[0]?.[0] as { dedupeMode?: unknown } | undefined
    return call?.dedupeMode
  }

  it('always_create → dedupeMode none', async () => {
    const result = await run(
      'crm.lead.create',
      makeCtx({ fields: { nombre: 'Ana', dedupeMode: 'always_create' } }),
    )
    expect(dedupeArg()).toBe('none')
    expect(result).toEqual({ leadId: 'lead-1', created: true, matchedBy: null, isFirstTouch: true })
  })

  it('match_email_phone → dedupeMode email_phone', async () => {
    await run('crm.lead.create', makeCtx({ fields: { nombre: 'Ana', dedupeMode: 'match_email_phone' } }))
    expect(dedupeArg()).toBe('email_phone')
  })

  it('upsert (por defecto) → dedupeMode auto', async () => {
    await run('crm.lead.create', makeCtx({ fields: { nombre: 'Ana' } }))
    expect(dedupeArg()).toBe('auto')
  })
})

