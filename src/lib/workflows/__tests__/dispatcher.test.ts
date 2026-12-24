import { describe, it, expect, vi, beforeEach } from 'vitest'

const mocks = vi.hoisted(() => ({
  workflowRunCreate: vi.fn(),
  workflowVersionFindFirst: vi.fn(),
  isWorkflowQueueEnabled: vi.fn(),
  enqueueWorkflowRun: vi.fn(),
  executeWorkflowRun: vi.fn(),
}))

vi.mock('@/lib/prisma', () => ({
  prisma: {
    workflowRun: { create: (...args: unknown[]) => mocks.workflowRunCreate(...args) },
    workflowVersion: { findFirst: (...args: unknown[]) => mocks.workflowVersionFindFirst(...args) },
  },
}))
vi.mock('@/lib/workflows/queue', () => ({
  isWorkflowQueueEnabled: (...args: unknown[]) => mocks.isWorkflowQueueEnabled(...args),
  enqueueWorkflowRun: (...args: unknown[]) => mocks.enqueueWorkflowRun(...args),
}))
vi.mock('@/lib/workflows/engine', () => ({
  executeWorkflowRun: (...args: unknown[]) => mocks.executeWorkflowRun(...args),
}))

import { dispatchWorkflowRun } from '@/lib/workflows/dispatcher'

const workflow = {
  id: 'wf-1',
  empresaId: 'emp-1',
  createdById: 'creator-1',
  triggerJson: { kind: 'WEBHOOK' },
  definitionJson: { nodes: [], edges: [], variables: {} },
  sedeId: 'sede-1',
}

describe('dispatchWorkflowRun (F5)', () => {
  beforeEach(() => {
    mocks.workflowRunCreate.mockReset().mockResolvedValue({ id: 'run-1' })
    mocks.workflowVersionFindFirst.mockReset().mockResolvedValue(null)
    mocks.isWorkflowQueueEnabled.mockReset()
    mocks.enqueueWorkflowRun.mockReset().mockResolvedValue(undefined)
    mocks.executeWorkflowRun.mockReset()
  })

  it('con Redis y trigger no manual, crea el run y encola (queued)', async () => {
    mocks.isWorkflowQueueEnabled.mockReturnValue(true)
    const result = await dispatchWorkflowRun({
      workflow,
      triggerKind: 'WEBHOOK',
      triggerPayload: { nombre: 'Ana', password: 'secreto' },
      actor: { kind: 'SYSTEM' },
      sedeId: 'sede-1',
      sedeSource: 'WORKFLOW',
    })

    expect(result.kind).toBe('queued')
    expect(mocks.workflowRunCreate).toHaveBeenCalledTimes(1)
    expect(mocks.enqueueWorkflowRun).toHaveBeenCalledTimes(1)
    expect(mocks.executeWorkflowRun).not.toHaveBeenCalled()

    // El payload en BD queda redactado; el job lleva el payload completo.
    const created = mocks.workflowRunCreate.mock.calls[0]?.[0] as { data: Record<string, unknown> }
    expect(JSON.stringify(created.data.triggerPayloadJson)).not.toContain('secreto')
    const job = mocks.enqueueWorkflowRun.mock.calls[0]?.[0] as { payload: Record<string, unknown>; runId: string }
    expect(job.payload.password).toBe('secreto')
    expect(job.runId).toBe('run-1')
  })

  it('MANUAL siempre ejecuta en línea aunque haya Redis', async () => {
    mocks.isWorkflowQueueEnabled.mockReturnValue(true)
    mocks.executeWorkflowRun.mockResolvedValue({ ok: true, runId: 'run-1', output: {} })
    const result = await dispatchWorkflowRun({
      workflow,
      triggerKind: 'MANUAL',
      triggerPayload: {},
      actor: { kind: 'USER', userId: 'user-1' },
      sedeId: 'sede-1',
      sedeSource: 'USER',
    })

    expect(result.kind).toBe('executed')
    expect(mocks.executeWorkflowRun).toHaveBeenCalledTimes(1)
    expect(mocks.workflowRunCreate).not.toHaveBeenCalled()
  })

  it('sin Redis ejecuta en línea (webhook incluido)', async () => {
    mocks.isWorkflowQueueEnabled.mockReturnValue(false)
    mocks.executeWorkflowRun.mockResolvedValue({ ok: true, runId: 'run-1', output: {} })
    const result = await dispatchWorkflowRun({
      workflow,
      triggerKind: 'WEBHOOK',
      triggerPayload: {},
      actor: { kind: 'SYSTEM' },
      sedeId: 'sede-1',
      sedeSource: 'WORKFLOW',
    })

    expect(result.kind).toBe('executed')
    expect(mocks.enqueueWorkflowRun).not.toHaveBeenCalled()
  })

  it('en producción resuelve y ejecuta la versión publicada (F7)', async () => {
    mocks.isWorkflowQueueEnabled.mockReturnValue(false)
    mocks.executeWorkflowRun.mockResolvedValue({ ok: true, runId: 'run-1', output: {} })
    mocks.workflowVersionFindFirst.mockResolvedValue({
      id: 'ver-1',
      version: 2,
      definitionJson: { nodes: [{ id: 'v', kind: 'NOTE', label: 'Publicado', config: {} }], edges: [], variables: {} },
      triggerJson: { kind: 'WEBHOOK' },
    })

    await dispatchWorkflowRun({
      workflow: { ...workflow, publishedVersionId: 'ver-1' },
      triggerKind: 'WEBHOOK',
      triggerPayload: {},
      actor: { kind: 'SYSTEM' },
      sedeId: 'sede-1',
      sedeSource: 'WORKFLOW',
    })

    const call = mocks.executeWorkflowRun.mock.calls[0]?.[0] as {
      workflow: { definitionJson: { nodes: Array<{ id: string }> } }
      workflowVersionId: string | null
    }
    expect(call.workflow.definitionJson.nodes[0]?.id).toBe('v')
    expect(call.workflowVersionId).toBe('ver-1')
  })

  it('el token de pruebas fuerza el borrador (usePublishedVersion: false)', async () => {
    mocks.isWorkflowQueueEnabled.mockReturnValue(false)
    mocks.executeWorkflowRun.mockResolvedValue({ ok: true, runId: 'run-1', output: {} })

    await dispatchWorkflowRun({
      workflow: { ...workflow, publishedVersionId: 'ver-1' },
      triggerKind: 'WEBHOOK',
      triggerPayload: {},
      actor: { kind: 'SYSTEM' },
      sedeId: 'sede-1',
      sedeSource: 'WORKFLOW',
      usePublishedVersion: false,
      resolvedVersion: null,
    })

    expect(mocks.workflowVersionFindFirst).not.toHaveBeenCalled()
    const call = mocks.executeWorkflowRun.mock.calls[0]?.[0] as { workflowVersionId: string | null }
    expect(call.workflowVersionId).toBeNull()
  })
})
