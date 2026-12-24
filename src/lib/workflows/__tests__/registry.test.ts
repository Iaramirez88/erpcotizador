import { describe, it, expect, vi } from 'vitest'

vi.mock('@/lib/crm', () => ({
  normalizeString: (value: unknown) => (typeof value === 'string' ? value.trim() : ''),
  parseOpportunityStage: (value: unknown) => (typeof value === 'string' && value.trim() ? value.trim() : null),
  parseLeadSource: (value: unknown) => (typeof value === 'string' && value.trim() ? value.trim() : null),
  parseLeadStatus: (value: unknown) => (typeof value === 'string' && value.trim() ? value.trim() : null),
  parseActivityType: (value: unknown) => (typeof value === 'string' && value.trim() ? value.trim() : null),
  parseTaskStatus: (value: unknown) => (typeof value === 'string' && value.trim() ? value.trim() : null),
  parseTaskPriority: (value: unknown) => (typeof value === 'string' && value.trim() ? value.trim() : null),
}))
vi.mock('@/lib/plan-limits', () => ({ checkPlanLimit: vi.fn() }))
vi.mock('@/lib/prisma', () => ({ prisma: {} }))
vi.mock('@/lib/crm-lead-capture', () => ({ upsertLeadFromInbound: vi.fn() }))
vi.mock('@/lib/email', () => ({ sendEmail: vi.fn() }))
vi.mock('@/lib/crm-whatsapp', () => ({
  getWhatsAppDispatchConfig: vi.fn(),
  normalizeWhatsAppRecipient: vi.fn(),
  sendWhatsAppTextMessage: vi.fn(),
}))
vi.mock('@/lib/marketing/adapters', () => ({ sendCampaignMessage: vi.fn() }))
vi.mock('@/lib/marketing/consent', () => ({
  getContactConsent: vi.fn(),
  isContactSuppressed: vi.fn(),
}))
vi.mock('@/lib/messaging-quota', () => ({
  buildUsageMeters: vi.fn(() => []),
  checkOutboundQuota: vi.fn(),
  formatViolation: vi.fn(),
  recordOutboundUsageEvent: vi.fn(),
  releaseOutboundQuota: vi.fn(),
  resolveMessagingQuota: vi.fn(),
}))

import {
  registerOperation,
  resolveOperation,
  getOperationByKey,
  listOperations,
  getCapabilityForActionKey,
  type WorkflowOperationDefinition,
} from '@/lib/workflows/modules'

function fakeOp(partial: Partial<WorkflowOperationDefinition> & { key: string; legacyKeys?: string[] }): WorkflowOperationDefinition {
  return {
    legacyKeys: [],
    category: 'test',
    label: partial.key,
    capability: { domain: 'CAPTACION', subdomain: 'WORKFLOWS', action: 'EXECUTE' },
    requiredModules: ['CRM'],
    sideEffects: 'none',
    idempotency: { strategy: 'run-node' },
    fields: [],
    outputKeys: [],
    handler: async () => ({}),
    ...partial,
  } as WorkflowOperationDefinition
}

describe('registro de operaciones (F2)', () => {
  it('registra las operaciones v1 y del Anexo A (F6) con key estable y legacyKeys', () => {
    expect(listOperations()).toHaveLength(22)

    expect(resolveOperation('create_lead')?.key).toBe('crm.lead.create')
    expect(resolveOperation('crm.lead.create')?.key).toBe('crm.lead.create')
    expect(resolveOperation('create_opportunity')?.key).toBe('crm.opportunity.create')
    expect(resolveOperation('create_task')?.key).toBe('tasks.task.create')
    expect(resolveOperation('send_email')?.key).toBe('email.send')
    expect(resolveOperation('send_whatsapp')?.key).toBe('whatsapp.text.send')
    expect(resolveOperation('send_notification')?.key).toBe('notifications.user.send')
    expect(resolveOperation('set_variable')?.key).toBe('variables.set')

    expect(resolveOperation('variables.text.combine')?.key).toBe('variables.text.combine')
    expect(resolveOperation('variables.calculate')?.key).toBe('variables.calculate')

    expect(getOperationByKey('email.send_template')).not.toBeNull()
    expect(getOperationByKey('whatsapp.template.send')).not.toBeNull()
    expect(getOperationByKey('whatsapp.document.send')).not.toBeNull()
    expect(getOperationByKey('notifications.owner.send')).not.toBeNull()

    expect(getOperationByKey('crm.lead.create')?.legacyKeys).toContain('create_lead')
  })

  it('resuelve null para operaciones desconocidas', () => {
    expect(resolveOperation('no.existe')).toBeNull()
    expect(getCapabilityForActionKey('no.existe')).toBeNull()
  })

  it('expone capability, requiredModules y sideEffects', () => {
    const email = getOperationByKey('email.send')
    expect(email?.capability).toEqual({ domain: 'CAPTACION', subdomain: 'CHANNELS', action: 'EXECUTE' })
    expect(email?.requiredModules).toContain('CRM')
    expect(email?.sideEffects).toBe('send')

    const notifications = getOperationByKey('notifications.user.send')
    expect(notifications?.capability).toEqual({ domain: 'CORE', subdomain: 'NOTIFICATIONS', action: 'CREATE' })
  })

  it('rechaza colisiones de key y de legacyKey', () => {
    expect(() => {
      registerOperation(fakeOp({ key: 'test.dupe.key', legacyKeys: ['dupe-legacy-a'] }))
    }).not.toThrow()

    expect(() => registerOperation(fakeOp({ key: 'test.dupe.key' }))).toThrow(/duplicada por key/)
    expect(() => registerOperation(fakeOp({ key: 'test.other', legacyKeys: ['dupe-legacy-a'] }))).toThrow(/legacyKey/)
  })
})
