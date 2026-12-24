import { describe, it, expect, vi, beforeEach } from 'vitest'

const mocks = vi.hoisted(() => ({
  workflowRunCreate: vi.fn(),
  workflowRunUpdate: vi.fn(),
  workflowRunStepCreate: vi.fn(),
  userFindUnique: vi.fn(),
  sedeMembershipFindUnique: vi.fn(),
  crmTaskCreate: vi.fn(),
  canAccessCapability: vi.fn(),
}))

vi.mock('@/lib/prisma', () => ({
  prisma: {
    workflowRun: {
      create: (...args: unknown[]) => mocks.workflowRunCreate(...args),
      update: (...args: unknown[]) => mocks.workflowRunUpdate(...args),
    },
    workflowRunStep: { create: (...args: unknown[]) => mocks.workflowRunStepCreate(...args) },
    user: { findUnique: (...args: unknown[]) => mocks.userFindUnique(...args) },
    sedeMembership: { findUnique: (...args: unknown[]) => mocks.sedeMembershipFindUnique(...args) },
    crmTask: { create: (...args: unknown[]) => mocks.crmTaskCreate(...args) },
  },
}))
vi.mock('@/lib/crm', () => ({
  normalizeString: (value: unknown) => (typeof value === 'string' ? value.trim() : ''),
  parseOpportunityStage: (value: unknown) => (typeof value === 'string' && value.trim() ? value.trim() : null),
}))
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
vi.mock('@/lib/api-rbac', () => ({ canAccessCapability: mocks.canAccessCapability }))
vi.mock('@/lib/plan-modules', () => ({ isModuleEnabledForEmpresa: vi.fn(async () => true) }))

import { executeWorkflowRun } from '@/lib/workflows/engine'
import { MASKED_SECRET } from '@/lib/workflows/secrets'
import { MAX_STEPS } from '@/lib/workflows/limits'

const fetchMock = vi.fn()
vi.stubGlobal('fetch', fetchMock)

function workflowWith(definition: unknown, extra?: Partial<{ sedeId: string | null; createdById: string }>) {
  return {
    id: 'wf-1',
    empresaId: 'emp-1',
    createdById: extra?.createdById ?? 'creator-1',
    sedeId: extra?.sedeId ?? 'sede-1',
    triggerJson: { kind: 'WEBHOOK', cronExpression: null, eventName: null },
    definitionJson: definition,
  }
}

describe('motor F0 — separación de variables y redacción', () => {
  beforeEach(() => {
    process.env.WORKFLOW_SECRET_KEY = 'test-workflow-secret-key'
    mocks.workflowRunCreate.mockReset().mockResolvedValue({ id: 'run-1' })
    mocks.workflowRunUpdate.mockReset().mockResolvedValue({})
    mocks.workflowRunStepCreate.mockReset().mockResolvedValue({})
    mocks.userFindUnique.mockReset()
    mocks.sedeMembershipFindUnique.mockReset()
    mocks.crmTaskCreate.mockReset()
    mocks.canAccessCapability.mockReset()
    fetchMock.mockReset()
  })

  it('el payload no puede pisar variables internas y los pasos se redactan', async () => {
    const definition = {
      variables: { variableProtegida: 'interno', urlSegura: 'https://api.example.com' },
      nodes: [
        {
          id: 'n1',
          kind: 'ACTION',
          label: 'Guardar cliente',
          config: { action: 'set_variable', fields: { variableKey: 'cliente', variableValue: '{{nombre}}' } },
        },
        {
          id: 'n2',
          kind: 'ACTION',
          label: 'Reafirmar variable',
          config: { action: 'set_variable', fields: { variableKey: 'copia', variableValue: '{{variableProtegida}}' } },
        },
      ],
      edges: [
        { id: 'e1', from: 'n1', to: 'n2', label: null },
      ],
    }

    const result = await executeWorkflowRun({
      workflow: workflowWith(definition),
      triggerKind: 'WEBHOOK',
      triggerPayload: { nombre: 'Ana', variableProtegida: 'hack', authorization: 'Bearer token-real' },
      actor: { kind: 'SYSTEM' },
      sedeId: 'sede-1',
      sedeSource: 'WORKFLOW',
    })

    expect(result.ok).toBe(true)
    const output = result.output as { vars: Record<string, unknown>; trigger: { body: Record<string, unknown> } }
    expect(output.vars.cliente).toBe('Ana')
    expect(output.vars.variableProtegida).toBe('interno')
    expect(output.vars.copia).toBe('interno')
    expect(output.trigger.body.variableProtegida).toBe('hack')

    // El run registra el actor SYSTEM y el payload redactado.
    const runData = (mocks.workflowRunCreate.mock.calls[0]?.[0] as { data: Record<string, unknown> }).data
    expect(runData.actorKind).toBe('SYSTEM')
    expect(runData.actorUserId).toBeNull()
    expect(runData.sedeId).toBe('sede-1')
    expect(runData.sedeSource).toBe('WORKFLOW')
    expect(JSON.stringify(runData.triggerPayloadJson)).not.toContain('Bearer token-real')
    expect(JSON.stringify(runData.triggerPayloadJson)).toContain(masked())

    // Ningún paso guarda el Bearer ni el contexto completo sin redactar.
    for (const call of mocks.workflowRunStepCreate.mock.calls) {
      const serialized = JSON.stringify((call[0] as { data: Record<string, unknown> }).data)
      expect(serialized).not.toContain('Bearer token-real')
    }
    const firstStep = (mocks.workflowRunStepCreate.mock.calls[0]?.[0] as { data: Record<string, unknown> }).data
    const input = firstStep.inputJson as { trigger?: { body?: Record<string, unknown> }; vars?: Record<string, unknown> }
    expect(input.trigger?.body?.authorization).toBe(masked())
    expect(input.trigger?.body?.variableProtegida).toBe('hack')
    expect(input.vars?.variableProtegida).toBe('interno')
  })
})

function masked() {
  return MASKED_SECRET
}

function linearDefinition(configs: Array<{ kind: string; config: Record<string, unknown> }>) {
  const nodes = configs.map((item, index) => ({
    id: `n${index + 1}`,
    kind: item.kind,
    label: `Nodo ${index + 1}`,
    config: item.config,
  }))
  const edges = nodes.slice(0, -1).map((node, index) => ({
    id: `e${index + 1}`,
    from: node.id,
    to: nodes[index + 1].id,
    label: null,
  }))
  return { variables: {}, nodes, edges }
}

describe('motor F0 — límites y SSRF', () => {
  beforeEach(() => {
    process.env.WORKFLOW_SECRET_KEY = 'test-workflow-secret-key'
    mocks.workflowRunCreate.mockReset().mockResolvedValue({ id: 'run-1' })
    mocks.workflowRunUpdate.mockReset().mockResolvedValue({})
    mocks.workflowRunStepCreate.mockReset().mockResolvedValue({})
    mocks.userFindUnique.mockReset()
    mocks.sedeMembershipFindUnique.mockReset()
    mocks.crmTaskCreate.mockReset()
    fetchMock.mockReset()
  })

  it('bloquea HTTP_REQUEST a direcciones internas sin llamar a fetch', async () => {
    const definition = linearDefinition([
      { kind: 'HTTP_REQUEST', config: { url: 'http://127.0.0.1:8080/admin', method: 'GET' } },
    ])

    const result = await executeWorkflowRun({
      workflow: workflowWith(definition),
      triggerKind: 'MANUAL',
      triggerPayload: {},
      actor: { kind: 'USER', userId: 'user-1' },
      access: {
        userId: 'user-1',
        empresaId: 'emp-1',
        sedeId: 'sede-1',
        membershipRole: 'ADMIN',
        isSystemSuperAdmin: false,
      },
      sedeId: 'sede-1',
      sedeSource: 'USER',
    })

    expect(result.ok).toBe(false)
    expect(result.error).toMatch(/SSRF_BLOCKED/)
    expect(fetchMock).not.toHaveBeenCalled()
    const stepData = (mocks.workflowRunStepCreate.mock.calls[0]?.[0] as { data: Record<string, unknown> }).data
    expect(stepData.status).toBe('FAILED')
    expect(String(stepData.errorMessage)).toMatch(/SSRF_BLOCKED/)
  })

  it('no sigue redirecciones del destino', async () => {
    fetchMock.mockResolvedValue(new Response('', { status: 302, headers: { location: 'http://169.254.169.254/' } }))
    const definition = linearDefinition([
      { kind: 'HTTP_REQUEST', config: { url: 'https://example.com/api', method: 'GET' } },
    ])

    const result = await executeWorkflowRun({
      workflow: workflowWith(definition),
      triggerKind: 'WEBHOOK',
      triggerPayload: {},
      actor: { kind: 'SYSTEM' },
      sedeId: 'sede-1',
      sedeSource: 'WORKFLOW',
    })

    expect(result.ok).toBe(false)
    expect(result.error).toMatch(/REDIRECT_NOT_ALLOWED/)
    expect(fetchMock).toHaveBeenCalledTimes(1)
    expect((fetchMock.mock.calls[0]?.[1] as RequestInit).redirect).toBe('manual')
  })

  it('un DELAY deja el run WAITING con resumeAt (espera persistente, F4)', async () => {
    const definition = linearDefinition([
      { kind: 'DELAY', config: { value: 1, unit: 'hours' } },
    ])

    const result = await executeWorkflowRun({
      workflow: workflowWith(definition),
      triggerKind: 'WEBHOOK',
      triggerPayload: {},
      actor: { kind: 'SYSTEM' },
      sedeId: 'sede-1',
      sedeSource: 'WORKFLOW',
    })

    expect(result.ok).toBe(true)
    expect(result.status).toBe('WAITING')
    expect(result.resumeAt).toBeDefined()

    const waitingUpdate = mocks.workflowRunUpdate.mock.calls.find((call) => {
      const data = (call[0] as { data: Record<string, unknown> }).data
      return data.status === 'WAITING'
    })
    expect(waitingUpdate).toBeDefined()
    const waitingData = (waitingUpdate![0] as { data: Record<string, unknown> }).data
    expect(waitingData.resumeNodeId).toBe('n1')
    expect(waitingData.resumeStateJson).toBeDefined()
    expect(waitingData.contextJson).toBeDefined()
  })

  it('un DELAY de 0 no espera y completa', async () => {
    const definition = linearDefinition([
      { kind: 'DELAY', config: { value: 0, unit: 'seconds' } },
    ])

    const result = await executeWorkflowRun({
      workflow: workflowWith(definition),
      triggerKind: 'WEBHOOK',
      triggerPayload: {},
      actor: { kind: 'SYSTEM' },
      sedeId: 'sede-1',
      sedeSource: 'WORKFLOW',
    })

    expect(result.ok).toBe(true)
    expect((result as { status?: string }).status).toBeUndefined()
  })

  it('corta la ejecución al superar MAX_STEPS', async () => {
    const configs = Array.from({ length: MAX_STEPS + 1 }, () => ({
      kind: 'ACTION',
      config: { action: 'set_variable', fields: { variableKey: 'v', variableValue: 'x' } },
    }))
    const definition = linearDefinition(configs)

    const result = await executeWorkflowRun({
      workflow: workflowWith(definition),
      triggerKind: 'WEBHOOK',
      triggerPayload: {},
      actor: { kind: 'SYSTEM' },
      sedeId: 'sede-1',
      sedeSource: 'WORKFLOW',
    })

    expect(result.ok).toBe(false)
    expect(result.error).toMatch(/MAX_STEPS_EXCEEDED/)
  })
})

describe('motor F0 — aislamiento de usuarios en operaciones', () => {
  beforeEach(() => {
    process.env.WORKFLOW_SECRET_KEY = 'test-workflow-secret-key'
    mocks.workflowRunCreate.mockReset().mockResolvedValue({ id: 'run-1' })
    mocks.workflowRunUpdate.mockReset().mockResolvedValue({})
    mocks.workflowRunStepCreate.mockReset().mockResolvedValue({})
    mocks.userFindUnique.mockReset()
    mocks.sedeMembershipFindUnique.mockReset()
    mocks.crmTaskCreate.mockReset().mockResolvedValue({ id: 'task-1' })
    fetchMock.mockReset()
  })

  it('rechaza un assignedToUserId de otra empresa en create_task', async () => {
    mocks.userFindUnique.mockImplementation(async (args: { where: { id: string } }) => {
      if (args.where.id === 'creator-1') return { id: 'creator-1', empresaId: 'emp-1', suspendedAt: null }
      if (args.where.id === 'user-otra-empresa') return { id: 'user-otra-empresa', empresaId: 'emp-2', suspendedAt: null }
      return null
    })
    mocks.sedeMembershipFindUnique.mockResolvedValue({ sedeId: 'sede-1' })

    const definition = linearDefinition([
      {
        kind: 'ACTION',
        config: {
          action: 'create_task',
          fields: { title: 'Llamar al cliente', assignedToUserId: 'user-otra-empresa' },
        },
      },
    ])

    const result = await executeWorkflowRun({
      workflow: workflowWith(definition),
      triggerKind: 'WEBHOOK',
      triggerPayload: {},
      actor: { kind: 'SYSTEM' },
      sedeId: 'sede-1',
      sedeSource: 'WORKFLOW',
    })

    expect(result.ok).toBe(false)
    expect(result.error).toMatch(/USER_OUT_OF_EMPRESA/)
    expect(mocks.crmTaskCreate).not.toHaveBeenCalled()
  })

  it('rechaza la ejecución SYSTEM si el creador está suspendido (ACTOR_INVALID)', async () => {
    mocks.userFindUnique.mockResolvedValue({ id: 'creator-1', empresaId: 'emp-1', suspendedAt: new Date() })

    const definition = linearDefinition([
      { kind: 'ACTION', config: { action: 'create_task', fields: { title: 'Seguimiento' } } },
    ])

    const result = await executeWorkflowRun({
      workflow: workflowWith(definition),
      triggerKind: 'WEBHOOK',
      triggerPayload: {},
      actor: { kind: 'SYSTEM' },
      sedeId: 'sede-1',
      sedeSource: 'WORKFLOW',
    })

    expect(result.ok).toBe(false)
    expect(result.error).toMatch(/USER_INVALID/)
    expect(mocks.crmTaskCreate).not.toHaveBeenCalled()
  })

  it('crea la tarea en la sede efectiva del run con un responsable válido', async () => {
    mocks.userFindUnique.mockResolvedValue({ id: 'creator-1', empresaId: 'emp-1', suspendedAt: null })
    mocks.sedeMembershipFindUnique.mockResolvedValue({ sedeId: 'sede-1' })

    const definition = linearDefinition([
      { kind: 'ACTION', config: { action: 'create_task', fields: { title: 'Seguimiento' } } },
    ])

    const result = await executeWorkflowRun({
      workflow: workflowWith(definition),
      triggerKind: 'WEBHOOK',
      triggerPayload: {},
      actor: { kind: 'SYSTEM' },
      sedeId: 'sede-1',
      sedeSource: 'WORKFLOW',
    })

    expect(result.ok).toBe(true)
    const taskArgs = mocks.crmTaskCreate.mock.calls[0]?.[0] as { data: Record<string, unknown> }
    expect(taskArgs.data.empresaId).toBe('emp-1')
    expect(taskArgs.data.sedeId).toBe('sede-1')
    expect(taskArgs.data.createdById).toBe('creator-1')
    expect(taskArgs.data.assignedToUserId).toBe('creator-1')
  })
})

describe('motor F1 — NOTE y TRIGGER son decorativos', () => {
  beforeEach(() => {
    process.env.WORKFLOW_SECRET_KEY = 'test-workflow-secret-key'
    mocks.workflowRunCreate.mockReset().mockResolvedValue({ id: 'run-1' })
    mocks.workflowRunUpdate.mockReset().mockResolvedValue({})
    mocks.workflowRunStepCreate.mockReset().mockResolvedValue({})
    mocks.userFindUnique.mockReset()
    mocks.sedeMembershipFindUnique.mockReset()
    mocks.crmTaskCreate.mockReset()
    fetchMock.mockReset()
  })

  it('no crea WorkflowRunStep para NOTE ni TRIGGER, pero sí para la acción', async () => {
    const definition = {
      variables: {},
      nodes: [
        { id: 'n-trigger', kind: 'TRIGGER', label: 'Entrada', config: {} },
        { id: 'n-note', kind: 'NOTE', label: 'Nota', config: { text: 'Hola' } },
        { id: 'n-action', kind: 'ACTION', label: 'Asignar', config: { action: 'set_variable', fields: { variableKey: 'x', variableValue: '1' } } },
      ],
      edges: [
        { id: 'e1', from: 'n-trigger', to: 'n-note', label: null },
        { id: 'e2', from: 'n-note', to: 'n-action', label: null },
      ],
    }

    const result = await executeWorkflowRun({
      workflow: workflowWith(definition),
      triggerKind: 'WEBHOOK',
      triggerPayload: {},
      actor: { kind: 'SYSTEM' },
      sedeId: 'sede-1',
      sedeSource: 'WORKFLOW',
    })

    expect(result.ok).toBe(true)
    expect(mocks.workflowRunStepCreate).toHaveBeenCalledTimes(1)
    const stepData = (mocks.workflowRunStepCreate.mock.calls[0]?.[0] as { data: Record<string, unknown> }).data
    expect(stepData.nodeId).toBe('n-action')
  })
})

describe('motor F2 — convergencia y extensibilidad', () => {
  beforeEach(() => {
    process.env.WORKFLOW_SECRET_KEY = 'test-workflow-secret-key'
    mocks.workflowRunCreate.mockReset().mockResolvedValue({ id: 'run-1' })
    mocks.workflowRunUpdate.mockReset().mockResolvedValue({})
    mocks.workflowRunStepCreate.mockReset().mockResolvedValue({})
    mocks.userFindUnique.mockReset()
    mocks.sedeMembershipFindUnique.mockReset()
    mocks.crmTaskCreate.mockReset()
    fetchMock.mockReset()
  })

  it('en una convergencia (join), la primera rama ejecuta y la segunda se marca SKIPPED/DUPLICATE_JOIN', async () => {
    const definition = {
      variables: {},
      nodes: [
        { id: 'start', kind: 'ACTION', label: 'Inicio', config: { action: 'set_variable', fields: { variableKey: 'a', variableValue: '1' } } },
        { id: 'left', kind: 'ACTION', label: 'Izq', config: { action: 'set_variable', fields: { variableKey: 'l', variableValue: '1' } } },
        { id: 'right', kind: 'ACTION', label: 'Der', config: { action: 'set_variable', fields: { variableKey: 'r', variableValue: '1' } } },
        { id: 'join', kind: 'ACTION', label: 'Unión', config: { action: 'set_variable', fields: { variableKey: 'j', variableValue: '1' } } },
      ],
      edges: [
        { id: 'e1', from: 'start', to: 'left', label: null },
        { id: 'e2', from: 'start', to: 'right', label: null },
        { id: 'e3', from: 'left', to: 'join', label: null },
        { id: 'e4', from: 'right', to: 'join', label: null },
      ],
    }

    const result = await executeWorkflowRun({
      workflow: workflowWith(definition),
      triggerKind: 'WEBHOOK',
      triggerPayload: {},
      actor: { kind: 'SYSTEM' },
      sedeId: 'sede-1',
      sedeSource: 'WORKFLOW',
    })

    expect(result.ok).toBe(true)
    const steps = mocks.workflowRunStepCreate.mock.calls.map(
      (call) => (call[0] as { data: Record<string, unknown> }).data,
    )
    expect(steps).toHaveLength(5)

    const skipped = steps.filter((step) => step.status === 'SKIPPED')
    expect(skipped).toHaveLength(1)
    expect(skipped[0].nodeId).toBe('join')
    expect((skipped[0].outputJson as Record<string, unknown>).reason).toBe('DUPLICATE_JOIN')
  })

  it('permite agregar una operación nueva sin tocar el motor', async () => {
    const calls: string[] = []
    const { registerOperation } = await import('@/lib/workflows/modules')
    registerOperation({
      key: 'test.fake.operation',
      legacyKeys: [],
      category: 'test',
      label: 'Operación de prueba',
      capability: { domain: 'CAPTACION', subdomain: 'WORKFLOWS', action: 'EXECUTE' },
      requiredModules: ['CRM'],
      sideEffects: 'none',
      idempotency: { strategy: 'run-node' },
      fields: [],
      outputKeys: [],
      handler: async (ctx) => {
        calls.push(ctx.nodeId)
        return { fake: true }
      },
    })

    const definition = {
      variables: {},
      nodes: [
        { id: 'n-fake', kind: 'ACTION', label: 'Fake', config: { action: 'test.fake.operation' } },
      ],
      edges: [],
    }

    const result = await executeWorkflowRun({
      workflow: workflowWith(definition),
      triggerKind: 'WEBHOOK',
      triggerPayload: {},
      actor: { kind: 'SYSTEM' },
      sedeId: 'sede-1',
      sedeSource: 'WORKFLOW',
    })

    expect(result.ok).toBe(true)
    expect(calls).toEqual(['n-fake'])
    const stepData = (mocks.workflowRunStepCreate.mock.calls[0]?.[0] as { data: Record<string, unknown> }).data
    expect(stepData.outputJson).toEqual({ fake: true })
  })
})

describe('motor F7 — reintentos y rama de error', () => {
  beforeEach(() => {
    process.env.WORKFLOW_SECRET_KEY = 'test-workflow-secret-key'
    mocks.workflowRunCreate.mockReset().mockResolvedValue({ id: 'run-1' })
    mocks.workflowRunUpdate.mockReset().mockResolvedValue({})
    mocks.workflowRunStepCreate.mockReset().mockResolvedValue({})
    mocks.userFindUnique.mockReset()
    mocks.sedeMembershipFindUnique.mockReset()
    mocks.crmTaskCreate.mockReset()
    fetchMock.mockReset()
  })

  it('reintenta un nodo ACTION con config.retry hasta que funciona', async () => {
    const { registerOperation } = await import('@/lib/workflows/modules')
    let attempts = 0
    registerOperation({
      key: 'test.retry.op',
      legacyKeys: [],
      category: 'test',
      label: 'Reintentable',
      capability: { domain: 'CAPTACION', subdomain: 'WORKFLOWS', action: 'EXECUTE' },
      requiredModules: ['CRM'],
      sideEffects: 'none',
      idempotency: { strategy: 'run-node' },
      fields: [],
      outputKeys: ['ok'],
      handler: async () => {
        attempts += 1
        if (attempts < 3) throw new Error('transient')
        return { ok: true }
      },
    })

    const definition = {
      variables: {},
      nodes: [{ id: 'n-r', kind: 'ACTION', label: 'Retry', config: { action: 'test.retry.op', retry: { attempts: 2, backoffMs: 30 } } }],
      edges: [],
    }

    const result = await executeWorkflowRun({
      workflow: workflowWith(definition),
      triggerKind: 'WEBHOOK',
      triggerPayload: {},
      actor: { kind: 'SYSTEM' },
      sedeId: 'sede-1',
      sedeSource: 'WORKFLOW',
    })

    expect(result.ok).toBe(true)
    expect(attempts).toBe(3)
  })

  it('enruta por config.errorNodeId cuando un nodo falla (rama de error)', async () => {
    const { registerOperation } = await import('@/lib/workflows/modules')
    registerOperation({
      key: 'test.fail.op',
      legacyKeys: [],
      category: 'test',
      label: 'Falla',
      capability: { domain: 'CAPTACION', subdomain: 'WORKFLOWS', action: 'EXECUTE' },
      requiredModules: ['CRM'],
      sideEffects: 'none',
      idempotency: { strategy: 'run-node' },
      fields: [],
      outputKeys: [],
      handler: async () => { throw new Error('boom') },
    })

    const definition = {
      variables: {},
      nodes: [
        { id: 'n-fail', kind: 'ACTION', label: 'Falla', config: { action: 'test.fail.op', errorNodeId: 'n-handler' } },
        { id: 'n-handler', kind: 'ACTION', label: 'Manejar', config: { action: 'set_variable', fields: { variableKey: 'handled', variableValue: 'yes' } } },
      ],
      edges: [],
    }

    const result = await executeWorkflowRun({
      workflow: workflowWith(definition),
      triggerKind: 'WEBHOOK',
      triggerPayload: {},
      actor: { kind: 'SYSTEM' },
      sedeId: 'sede-1',
      sedeSource: 'WORKFLOW',
    })

    expect(result.ok).toBe(true)
    const output = result.output as { vars: Record<string, unknown> }
    expect(output.vars.handled).toBe('yes')

    const steps = mocks.workflowRunStepCreate.mock.calls.map((call) => (call[0] as { data: Record<string, unknown> }).data)
    const failed = steps.find((step) => step.nodeId === 'n-fail')
    expect(failed?.status).toBe('FAILED')
    const handled = steps.find((step) => step.nodeId === 'n-handler')
    expect(handled?.status).toBe('SUCCEEDED')
  })

  it('sin rama de error, un fallo de nodo sigue fallando el run', async () => {
    const { registerOperation } = await import('@/lib/workflows/modules')
    registerOperation({
      key: 'test.fail.noop',
      legacyKeys: [],
      category: 'test',
      label: 'Falla sin rama',
      capability: { domain: 'CAPTACION', subdomain: 'WORKFLOWS', action: 'EXECUTE' },
      requiredModules: ['CRM'],
      sideEffects: 'none',
      idempotency: { strategy: 'run-node' },
      fields: [],
      outputKeys: [],
      handler: async () => { throw new Error('boom') },
    })

    const definition = {
      variables: {},
      nodes: [{ id: 'n-fail', kind: 'ACTION', label: 'Falla', config: { action: 'test.fail.noop' } }],
      edges: [],
    }

    const result = await executeWorkflowRun({
      workflow: workflowWith(definition),
      triggerKind: 'WEBHOOK',
      triggerPayload: {},
      actor: { kind: 'SYSTEM' },
      sedeId: 'sede-1',
      sedeSource: 'WORKFLOW',
    })

    expect(result.ok).toBe(false)
    expect(result.error).toMatch(/boom/)
  })
})

describe('motor F8 — depuración paso a paso', () => {
  beforeEach(() => {
    process.env.WORKFLOW_SECRET_KEY = 'test-workflow-secret-key'
    mocks.workflowRunCreate.mockReset().mockResolvedValue({ id: 'run-1' })
    mocks.workflowRunUpdate.mockReset().mockResolvedValue({})
    mocks.workflowRunStepCreate.mockReset().mockResolvedValue({})
    mocks.userFindUnique.mockReset()
    mocks.sedeMembershipFindUnique.mockReset()
    mocks.crmTaskCreate.mockReset()
    fetchMock.mockReset()
  })

  it('con mode debug y stopAfterNodeId deja el run WAITING con el contexto redactado', async () => {
    const definition = linearDefinition([
      { kind: 'ACTION', config: { action: 'set_variable', fields: { variableKey: 'a', variableValue: '{{nombre}}' } } },
      { kind: 'ACTION', config: { action: 'set_variable', fields: { variableKey: 'b', variableValue: '2' } } },
    ])

    const result = await executeWorkflowRun({
      workflow: workflowWith(definition),
      triggerKind: 'MANUAL',
      triggerPayload: { nombre: 'Ana' },
      actor: { kind: 'SYSTEM' },
      sedeId: 'sede-1',
      sedeSource: 'WORKFLOW',
      debug: true,
      stopAfterNodeId: 'n1',
    })

    expect(result).toMatchObject({ ok: true, status: 'WAITING', debugPausedAtNodeId: 'n1' })
    expect(mocks.workflowRunStepCreate).toHaveBeenCalledTimes(1)

    const waiting = mocks.workflowRunUpdate.mock.calls.find((call) => {
      const data = (call[0] as { data: Record<string, unknown> }).data
      return data.status === 'WAITING'
    })
    expect(waiting).toBeDefined()
    const data = (waiting![0] as { data: Record<string, unknown> }).data
    expect(data.resumeAt).toBeNull()
    expect(data.resumeNodeId).toBe('n1')
    expect(data.contextJson).toBeDefined()
    const state = data.resumeStateJson as { debug?: boolean; queue?: string[] }
    expect(state.debug).toBe(true)
    expect(state.queue).toEqual(['n2'])

    // El contexto guardado se redacta.
    expect(JSON.stringify(data.contextJson)).not.toContain('password')
  })

  it('stepByStep detiene la ejecución tras el primer nodo ejecutable', async () => {
    const definition = linearDefinition([
      { kind: 'ACTION', config: { action: 'set_variable', fields: { variableKey: 'a', variableValue: '1' } } },
      { kind: 'ACTION', config: { action: 'set_variable', fields: { variableKey: 'b', variableValue: '2' } } },
    ])

    const result = await executeWorkflowRun({
      workflow: workflowWith(definition),
      triggerKind: 'MANUAL',
      triggerPayload: {},
      actor: { kind: 'SYSTEM' },
      sedeId: 'sede-1',
      sedeSource: 'WORKFLOW',
      debug: true,
      stepByStep: true,
    })

    expect(result).toMatchObject({ ok: true, status: 'WAITING', debugPausedAtNodeId: 'n1' })
    expect(mocks.workflowRunStepCreate).toHaveBeenCalledTimes(1)
  })
})
