import { describe, it, expect, vi } from 'vitest'

vi.mock('@/lib/crm', () => ({
  normalizeString: (value: unknown) => (typeof value === 'string' ? value.trim() : ''),
  parseOpportunityStage: (value: unknown) => (typeof value === 'string' && value.trim() ? value.trim() : null),
}))
vi.mock('@/lib/prisma', () => ({ prisma: {} }))
vi.mock('@/lib/crm-lead-capture', () => ({ upsertLeadFromInbound: vi.fn() }))
vi.mock('@/lib/email', () => ({ sendEmail: vi.fn() }))
vi.mock('@/lib/crm-whatsapp', () => ({
  getWhatsAppDispatchConfig: vi.fn(),
  normalizeWhatsAppRecipient: vi.fn(),
  sendWhatsAppTextMessage: vi.fn(),
}))
vi.mock('@/lib/messaging-quota', () => ({
  checkOutboundQuota: vi.fn(),
  formatViolation: vi.fn(),
  recordOutboundUsageEvent: vi.fn(),
  releaseOutboundQuota: vi.fn(),
}))

import { WORKFLOW_TEMPLATES } from '@/lib/workflow-templates'
import { validateWorkflowDefinition, validateWorkflowTrigger } from '@/lib/workflows/validation'

describe('plantillas de workflows (F1)', () => {
  it('hay exactamente 5 plantillas con ids únicos', () => {
    expect(WORKFLOW_TEMPLATES).toHaveLength(5)
    const ids = WORKFLOW_TEMPLATES.map((template) => template.id)
    expect(new Set(ids).size).toBe(ids.length)
  })

  it('todas las plantillas validan (definición y trigger)', () => {
    for (const template of WORKFLOW_TEMPLATES) {
      expect(() => validateWorkflowTrigger(template.trigger), template.id).not.toThrow()
      expect(() => validateWorkflowDefinition(template.definition), template.id).not.toThrow()
    }
  })

  it('la plantilla lookup-api ya no tiene condición inválida', () => {
    const lookup = WORKFLOW_TEMPLATES.find((template) => template.id === 'lookup-api')
    expect(lookup).toBeDefined()

    const condition = lookup?.definition.nodes.find((node) => node.kind === 'CONDITION')
    expect(condition).toBeDefined()
    expect(condition?.config).toMatchObject({ field: '{{lookupStatus}}', operator: 'eq', value: '200' })
    expect(condition?.config).not.toHaveProperty('text')

    const httpNode = lookup?.definition.nodes.find((node) => node.kind === 'HTTP_REQUEST')
    expect(httpNode?.config).toMatchObject({ responseVariable: 'lookup' })
  })

  it('snapshot de los ids de plantillas (estabilidad)', () => {
    expect(WORKFLOW_TEMPLATES.map((template) => template.id)).toMatchInlineSnapshot(`
      [
        "echo-webhook",
        "forward-webhook",
        "lookup-api",
        "create-lead",
        "full-flow",
      ]
    `)
  })
})
