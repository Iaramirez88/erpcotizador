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
  WORKFLOW_SCHEMA_VERSION,
  WorkflowValidationError,
  validateWorkflowDefinition,
  validateWorkflowTrigger,
} from '@/lib/workflows/validation'

function definitionWith(partial: Record<string, unknown>) {
  return {
    nodes: [
      { id: 'n-trigger', kind: 'TRIGGER', label: 'Entrada', config: {} },
      { id: 'n-action', kind: 'ACTION', label: 'Acción', config: { action: 'create_lead', fields: {} } },
    ],
    edges: [{ id: 'e1', from: 'n-trigger', to: 'n-action', label: null }],
    variables: {},
    ...partial,
  }
}

describe('validateWorkflowDefinition (F1)', () => {
  it('acepta una definición v1 válida (sin schemaVersion)', () => {
    const result = validateWorkflowDefinition(definitionWith({}))
    expect(result.nodes).toHaveLength(2)
    expect(result.edges).toHaveLength(1)
  })

  it('acepta schemaVersion 2 y rechaza versiones no soportadas', () => {
    expect(validateWorkflowDefinition(definitionWith({ schemaVersion: 2 })).nodes).toHaveLength(2)
    expect(() => validateWorkflowDefinition(definitionWith({ schemaVersion: 99 }))).toThrowError(
      expect.objectContaining({ code: 'UNSUPPORTED_SCHEMA_VERSION' }),
    )
  })

  it('rechaza un tipo de nodo desconocido (sin degradar a NOTE)', () => {
    const definition = definitionWith({})
    ;(definition.nodes[0] as { kind: string }).kind = 'NODO_INVENTADO'
    expect(() => validateWorkflowDefinition(definition)).toThrowError(
      expect.objectContaining({ code: 'UNKNOWN_NODE_KIND' }),
    )
  })

  it('rechaza ids de nodo duplicados', () => {
    const definition = definitionWith({})
    definition.nodes.push({ ...definition.nodes[0] })
    expect(() => validateWorkflowDefinition(definition)).toThrowError(
      expect.objectContaining({ code: 'DUPLICATE_NODE_ID' }),
    )
  })

  it('rechaza aristas hacia nodos inexistentes', () => {
    const definition = definitionWith({ edges: [{ id: 'e1', from: 'n-trigger', to: 'no-existe', label: null }] })
    expect(() => validateWorkflowDefinition(definition)).toThrowError(
      expect.objectContaining({ code: 'INVALID_EDGE' }),
    )
  })

  it('valida etiquetas de arista true/false/error (F8)', () => {
    for (const label of [null, 'true', 'false', 'error', 'Sí', 'No']) {
      expect(() =>
        validateWorkflowDefinition(
          definitionWith({ edges: [{ id: 'e1', from: 'n-trigger', to: 'n-action', label }] }),
        ),
      ).not.toThrow()
    }
    expect(() =>
      validateWorkflowDefinition(
        definitionWith({ edges: [{ id: 'e1', from: 'n-trigger', to: 'n-action', label: 'inventada' }] }),
      ),
    ).toThrowError(expect.objectContaining({ code: 'INVALID_EDGE_LABEL', path: 'edges.e1' }))
  })

  it('rechaza operaciones no registradas y acciones sin operación', () => {
    const unknown = definitionWith({
      nodes: [{ id: 'n1', kind: 'ACTION', label: 'x', config: { action: 'hack_the_planet' } }],
      edges: [],
    })
    expect(() => validateWorkflowDefinition(unknown)).toThrowError(
      expect.objectContaining({ code: 'UNKNOWN_OPERATION' }),
    )

    const missing = definitionWith({
      nodes: [{ id: 'n1', kind: 'ACTION', label: 'x', config: {} }],
      edges: [],
    })
    expect(() => validateWorkflowDefinition(missing)).toThrowError(
      expect.objectContaining({ code: 'MISSING_OPERATION' }),
    )
  })

  it('acepta operationKey v2 reservado y variables inválidas se rechazan', () => {
    const v2 = definitionWith({
      nodes: [{ id: 'n1', kind: 'ACTION', label: 'x', config: { operationKey: 'crm.lead.create' } }],
      edges: [],
    })
    expect(validateWorkflowDefinition(v2).nodes).toHaveLength(1)

    expect(() => validateWorkflowDefinition(definitionWith({ variables: 'no-objeto' }))).toThrowError(
      expect.objectContaining({ code: 'INVALID_VARIABLES' }),
    )
  })

  it('valida campos requeridos por operación (F3)', () => {
    const definition = definitionWith({
      nodes: [{ id: 'n1', kind: 'ACTION', label: 'x', config: { action: 'send_email', fields: {} } }],
      edges: [],
    })
    expect(() => validateWorkflowDefinition(definition)).toThrowError(
      expect.objectContaining({ code: 'MISSING_REQUIRED_FIELD', path: 'nodes.n1.fields.to' }),
    )
  })

  it('expone un error tipado con code y path', () => {
    try {
      validateWorkflowDefinition(definitionWith({ schemaVersion: 3 }))
      throw new Error('no lanzó')
    } catch (error) {
      expect(error).toBeInstanceOf(WorkflowValidationError)
      expect((error as WorkflowValidationError).path).toBe('schemaVersion')
      expect((error as WorkflowValidationError).status).toBe(400)
    }
  })
})

describe('validateWorkflowTrigger (F1)', () => {
  it('acepta WEBHOOK y rechaza kind inválido', () => {
    expect(validateWorkflowTrigger({ kind: 'WEBHOOK' }).kind).toBe('WEBHOOK')
    expect(() => validateWorkflowTrigger({ kind: 'BATCH' })).toThrowError(
      expect.objectContaining({ code: 'INVALID_TRIGGER_KIND' }),
    )
  })

  it('exige cronExpression para CRON y eventName para EVENT', () => {
    expect(() => validateWorkflowTrigger({ kind: 'CRON' })).toThrowError(
      expect.objectContaining({ code: 'MISSING_CRON_EXPRESSION' }),
    )
    expect(() => validateWorkflowTrigger({ kind: 'EVENT' })).toThrowError(
      expect.objectContaining({ code: 'MISSING_EVENT_NAME' }),
    )
    expect(validateWorkflowTrigger({ kind: 'CRON', cronExpression: '*/15 * * * *' }).kind).toBe('CRON')
    expect(validateWorkflowTrigger({ kind: 'EVENT', eventName: 'campaign.created' }).kind).toBe('EVENT')
  })

  it('WORKFLOW_SCHEMA_VERSION es 2', () => {
    expect(WORKFLOW_SCHEMA_VERSION).toBe(2)
  })
})
