import { describe, it, expect, vi, beforeEach } from 'vitest'

const mocks = vi.hoisted(() => ({
  crmLead: { findFirst: vi.fn(), findMany: vi.fn(), update: vi.fn() },
  crmOpportunity: { findFirst: vi.fn(), update: vi.fn() },
  crmActivity: { create: vi.fn() },
  crmTask: { findFirst: vi.fn(), update: vi.fn() },
  cliente: { findUnique: vi.fn(), create: vi.fn() },
  checkPlanLimit: vi.fn(),
}))

vi.mock('@/lib/prisma', () => ({
  prisma: {
    crmLead: mocks.crmLead,
    crmOpportunity: mocks.crmOpportunity,
    crmActivity: mocks.crmActivity,
    crmTask: mocks.crmTask,
    cliente: mocks.cliente,
  },
}))
vi.mock('@/lib/crm', () => ({
  normalizeString: (value: unknown) => (typeof value === 'string' ? value.trim() : ''),
  parseLeadSource: (value: unknown) =>
    typeof value === 'string' && ['API', 'WHATSAPP'].includes(value.trim().toUpperCase())
      ? value.trim().toUpperCase()
      : null,
  parseLeadStatus: (value: unknown) =>
    typeof value === 'string' && ['NEW', 'CONTACTED'].includes(value.trim().toUpperCase())
      ? value.trim().toUpperCase()
      : null,
  parseActivityType: (value: unknown) =>
    typeof value === 'string' && ['NOTE', 'CALL'].includes(value.trim().toUpperCase())
      ? value.trim().toUpperCase()
      : null,
  parseOpportunityStage: (value: unknown) =>
    typeof value === 'string' && ['NEW', 'PROPOSAL'].includes(value.trim().toUpperCase())
      ? value.trim().toUpperCase()
      : null,
  parseTaskStatus: (value: unknown) =>
    typeof value === 'string' && ['OPEN', 'DONE'].includes(value.trim().toUpperCase())
      ? value.trim().toUpperCase()
      : null,
}))
vi.mock('@/lib/plan-limits', () => ({ checkPlanLimit: mocks.checkPlanLimit }))
vi.mock('@/lib/crm-lead-capture', () => ({ upsertLeadFromInbound: vi.fn(), findMatchingLead: vi.fn() }))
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

describe('operaciones CRM/tareas (F6)', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('crm.lead.update falla si el lead no existe en la empresa', async () => {
    mocks.crmLead.findFirst.mockResolvedValue(null)
    await expect(
      run('crm.lead.update', makeCtx({ fields: { leadId: 'lead-x', nombre: 'Ana' } })),
    ).rejects.toThrow(/LEAD_NOT_FOUND/)
    expect(mocks.crmLead.update).not.toHaveBeenCalled()
  })

  it('crm.lead.update aplica solo los campos configurados', async () => {
    mocks.crmLead.findFirst.mockResolvedValue({ id: 'lead-1' })
    mocks.crmLead.update.mockResolvedValue({})

    const result = await run(
      'crm.lead.update',
      makeCtx({ fields: { leadId: 'lead-1', nombre: 'Ana', source: 'whatsapp' } }),
    )
    expect(result).toEqual({ leadId: 'lead-1', updatedFields: ['nombre', 'source'] })
    expect(mocks.crmLead.update).toHaveBeenCalledWith({
      where: { id: 'lead-1' },
      data: { nombre: 'Ana', source: 'WHATSAPP' },
    })
  })

  it('crm.lead.assign valida el usuario destino antes de actualizar', async () => {
    mocks.crmLead.findFirst.mockResolvedValue({ id: 'lead-1' })
    mocks.crmLead.update.mockResolvedValue({})
    const ctx = makeCtx({ fields: { leadId: 'lead-1', assignedToUserId: 'user-2' } })

    const result = await run('crm.lead.assign', ctx)
    expect(ctx.requireUserInEmpresaSede).toHaveBeenCalledWith('user-2')
    expect(mocks.crmLead.update).toHaveBeenCalledWith({
      where: { id: 'lead-1' },
      data: { ownerUserId: 'user-2', assignedAt: expect.any(Date), assignedByUserId: 'user-1' },
    })
    expect(result).toEqual({ leadId: 'lead-1', assignedToUserId: 'user-2' })
  })

  it('crm.lead.search filtra por empresa y texto, y devuelve count', async () => {
    mocks.crmLead.findMany.mockResolvedValue([{ id: 'lead-1' }, { id: 'lead-2' }])

    const result = await run('crm.lead.search', makeCtx({ fields: { query: 'ana', status: 'new' } }))
    expect(result).toEqual({ leads: [{ id: 'lead-1' }, { id: 'lead-2' }], count: 2 })
    expect(mocks.crmLead.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          empresaId: 'emp-1',
          status: 'NEW',
          OR: [
            { nombre: { contains: 'ana', mode: 'insensitive' } },
            { empresaNombre: { contains: 'ana', mode: 'insensitive' } },
          ],
        },
        take: 10,
      }),
    )
  })

  it('crm.opportunity.change_stage rechaza etapas inválidas', async () => {
    await expect(
      run('crm.opportunity.change_stage', makeCtx({ fields: { opportunityId: 'opp-1', stage: 'rara' } })),
    ).rejects.toThrow(/STAGE_INVALID/)
    expect(mocks.crmOpportunity.update).not.toHaveBeenCalled()
  })

  it('crm.opportunity.change_stage actualiza la etapa y opcionalmente la clave de pipeline', async () => {
    mocks.crmOpportunity.findFirst.mockResolvedValue({ id: 'opp-1' })
    mocks.crmOpportunity.update.mockResolvedValue({})

    const result = await run(
      'crm.opportunity.change_stage',
      makeCtx({ fields: { opportunityId: 'opp-1', stage: 'proposal', pipelineStageId: 'stage-2' } }),
    )
    expect(result).toEqual({ opportunityId: 'opp-1', stage: 'PROPOSAL' })
    expect(mocks.crmOpportunity.update).toHaveBeenCalledWith({
      where: { id: 'opp-1' },
      data: { stage: 'PROPOSAL', pipelineStageId: 'stage-2' },
    })
  })

  it('crm.customer.create devuelve el cliente existente sin consumir plan', async () => {
    mocks.cliente.findUnique.mockResolvedValue({ id: 'cli-1' })

    const result = await run(
      'crm.customer.create',
      makeCtx({ fields: { nombre: 'Ana', tipoDocumento: 'CC', documento: '123' } }),
    )
    expect(result).toEqual({ customerId: 'cli-1', created: false })
    expect(mocks.checkPlanLimit).not.toHaveBeenCalled()
    expect(mocks.cliente.create).not.toHaveBeenCalled()
  })

  it('crm.customer.create respeta el límite del plan', async () => {
    mocks.cliente.findUnique.mockResolvedValue(null)
    mocks.checkPlanLimit.mockResolvedValue({ ok: false, message: 'Alcanzó el límite de clientes.' })

    await expect(
      run('crm.customer.create', makeCtx({ fields: { nombre: 'Ana', tipoDocumento: 'CC', documento: '123' } })),
    ).rejects.toThrow(/PLAN_LIMIT_REACHED/)
    expect(mocks.cliente.create).not.toHaveBeenCalled()
  })

  it('crm.customer.create crea el cliente en la empresa/sede del run', async () => {
    mocks.cliente.findUnique.mockResolvedValue(null)
    mocks.checkPlanLimit.mockResolvedValue({ ok: true })
    mocks.cliente.create.mockResolvedValue({ id: 'cli-2' })

    const result = await run(
      'crm.customer.create',
      makeCtx({ fields: { nombre: 'Ana', tipoDocumento: 'CC', documento: '999', email: 'ana@x.co' } }),
    )
    expect(result).toEqual({ customerId: 'cli-2', created: true })
    expect(mocks.cliente.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          nombre: 'Ana',
          documento: '999',
          empresaId: 'emp-1',
          sedeId: 'sede-1',
        }),
        select: { id: true },
      }),
    )
  })

  it('tasks.task.update_status valida el estado y marca completedAt al cerrar', async () => {
    await expect(
      run('tasks.task.update_status', makeCtx({ fields: { taskId: 'task-1', status: 'raro' } })),
    ).rejects.toThrow(/STATUS_INVALID/)

    mocks.crmTask.findFirst.mockResolvedValue({ id: 'task-1' })
    mocks.crmTask.update.mockResolvedValue({})
    const result = await run('tasks.task.update_status', makeCtx({ fields: { taskId: 'task-1', status: 'done' } }))
    expect(result).toEqual({ taskId: 'task-1', status: 'DONE' })
    expect(mocks.crmTask.update).toHaveBeenCalledWith({
      where: { id: 'task-1' },
      data: { status: 'DONE', completedAt: expect.any(Date) },
    })
  })

  it('crm.activity.create registra la actividad con el usuario responsable de datos', async () => {
    mocks.crmActivity.create.mockResolvedValue({
      id: 'act-1',
      occurredAt: new Date('2026-12-24T10:00:00.000Z'),
    })

    const result = await run(
      'crm.activity.create',
      makeCtx({ fields: { type: 'call', summary: 'Llamada de seguimiento', leadId: 'lead-1' } }),
    )
    expect(result).toEqual({ activityId: 'act-1', occurredAt: '2026-12-24T10:00:00.000Z' })
    expect(mocks.crmActivity.create).toHaveBeenCalledWith({
      data: {
        empresaId: 'emp-1',
        sedeId: 'sede-1',
        type: 'CALL',
        summary: 'Llamada de seguimiento',
        details: null,
        leadId: 'lead-1',
        opportunityId: null,
        clienteId: null,
        createdById: 'user-1',
      },
    })
  })
})
