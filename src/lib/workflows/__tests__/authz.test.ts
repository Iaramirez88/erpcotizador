import { describe, it, expect, vi, beforeEach } from 'vitest'

const mocks = vi.hoisted(() => ({
  prisma: {
    user: { findUnique: vi.fn() },
    sede: { findFirst: vi.fn() },
    sedeMembership: { findUnique: vi.fn(), findMany: vi.fn() },
    empresa: { findUnique: vi.fn() },
    userCapabilityGrant: { findFirst: vi.fn() },
  },
  isModuleEnabledForEmpresa: vi.fn(),
  canAccessCapability: vi.fn(),
}))

vi.mock('@/lib/prisma', () => ({ prisma: mocks.prisma }))
vi.mock('@/lib/plan-modules', () => ({ isModuleEnabledForEmpresa: mocks.isModuleEnabledForEmpresa }))
vi.mock('@/lib/api-rbac', () => ({ canAccessCapability: mocks.canAccessCapability }))

import {
  WorkflowAuthzError,
  actorForTrigger,
  assertEmpresaPuedeEjecutar,
  assertOperationCapabilities,
  assertUserInEmpresaSede,
  assertWorkflowScopeAccess,
  filterWorkflowsByScope,
  resolveCreateWorkflowSede,
  resolveRunSede,
  type WorkflowScopeAccess,
} from '@/lib/workflows/authz'

const access: WorkflowScopeAccess = {
  userId: 'user-1',
  empresaId: 'emp-1',
  sedeId: 'sede-1',
  membershipRole: 'VENDEDOR',
  isSystemSuperAdmin: false,
}

const adminAccess: WorkflowScopeAccess = { ...access, membershipRole: 'ADMIN' }

async function expectAuthzError(promise: Promise<unknown>, code: string) {
  await expect(promise).rejects.toBeInstanceOf(WorkflowAuthzError)
  await promise.catch((error: WorkflowAuthzError) => {
    expect(error.code).toBe(code)
  })
}

describe('actor de ejecución (P1)', () => {
  it('MANUAL exige usuario y devuelve USER', () => {
    expect(actorForTrigger({ triggerKind: 'MANUAL', userId: 'user-1' })).toEqual({ kind: 'USER', userId: 'user-1' })
    expect(() => actorForTrigger({ triggerKind: 'MANUAL' })).toThrow(WorkflowAuthzError)
  })

  it('WEBHOOK/CRON/EVENT usan SYSTEM sin userId', () => {
    for (const kind of ['WEBHOOK', 'CRON', 'EVENT'] as const) {
      expect(actorForTrigger({ triggerKind: kind })).toEqual({ kind: 'SYSTEM' })
    }
  })
})

describe('assertUserInEmpresaSede', () => {
  beforeEach(() => {
    mocks.prisma.user.findUnique.mockReset()
    mocks.prisma.sedeMembership.findUnique.mockReset()
  })

  it('acepta un usuario activo de la misma empresa y sede', async () => {
    mocks.prisma.user.findUnique.mockResolvedValue({ id: 'user-2', empresaId: 'emp-1', suspendedAt: null })
    mocks.prisma.sedeMembership.findUnique.mockResolvedValue({ sedeId: 'sede-1' })
    await expect(assertUserInEmpresaSede({ userId: 'user-2', empresaId: 'emp-1', sedeId: 'sede-1' })).resolves.toEqual({
      id: 'user-2',
      empresaId: 'emp-1',
    })
  })

  it('rechaza usuario inexistente o suspendido', async () => {
    mocks.prisma.user.findUnique.mockResolvedValueOnce(null)
    await expectAuthzError(assertUserInEmpresaSede({ userId: 'x', empresaId: 'emp-1' }), 'USER_INVALID')

    mocks.prisma.user.findUnique.mockResolvedValueOnce({ id: 'x', empresaId: 'emp-1', suspendedAt: new Date() })
    await expectAuthzError(assertUserInEmpresaSede({ userId: 'x', empresaId: 'emp-1' }), 'USER_INVALID')
  })

  it('rechaza usuario de otra empresa (aislamiento multiempresa)', async () => {
    mocks.prisma.user.findUnique.mockResolvedValue({ id: 'user-b', empresaId: 'emp-2', suspendedAt: null })
    await expectAuthzError(assertUserInEmpresaSede({ userId: 'user-b', empresaId: 'emp-1' }), 'USER_OUT_OF_EMPRESA')
  })

  it('rechaza usuario fuera de la sede (aislamiento multisede)', async () => {
    mocks.prisma.user.findUnique.mockResolvedValue({ id: 'user-2', empresaId: 'emp-1', suspendedAt: null })
    mocks.prisma.sedeMembership.findUnique.mockResolvedValue(null)
    await expectAuthzError(
      assertUserInEmpresaSede({ userId: 'user-2', empresaId: 'emp-1', sedeId: 'sede-2' }),
      'USER_OUT_OF_SEDE',
    )
  })
})

describe('assertEmpresaPuedeEjecutar (gating de módulo y plan)', () => {
  beforeEach(() => {
    mocks.prisma.empresa.findUnique.mockReset()
    mocks.isModuleEnabledForEmpresa.mockReset()
  })

  it('permite cuando el plan está vigente y el módulo activo', async () => {
    mocks.prisma.empresa.findUnique.mockResolvedValue({ planValidUntil: new Date(Date.now() + 86_400_000) })
    mocks.isModuleEnabledForEmpresa.mockResolvedValue(true)
    await expect(assertEmpresaPuedeEjecutar({ empresaId: 'emp-1' })).resolves.toBeUndefined()
    expect(mocks.isModuleEnabledForEmpresa).toHaveBeenCalledWith({ empresaId: 'emp-1', module: 'CRM' })
  })

  it('bloquea si el plan está vencido', async () => {
    mocks.prisma.empresa.findUnique.mockResolvedValue({ planValidUntil: new Date(Date.now() - 60_000) })
    mocks.isModuleEnabledForEmpresa.mockResolvedValue(true)
    await expectAuthzError(assertEmpresaPuedeEjecutar({ empresaId: 'emp-1' }), 'PLAN_EXPIRED')
  })

  it('bloquea si el módulo está deshabilitado', async () => {
    mocks.prisma.empresa.findUnique.mockResolvedValue({ planValidUntil: null })
    mocks.isModuleEnabledForEmpresa.mockResolvedValue(false)
    await expectAuthzError(assertEmpresaPuedeEjecutar({ empresaId: 'emp-1' }), 'MODULE_DISABLED')
  })

  it('bloquea si la empresa no existe', async () => {
    mocks.prisma.empresa.findUnique.mockResolvedValue(null)
    await expectAuthzError(assertEmpresaPuedeEjecutar({ empresaId: 'emp-x' }), 'EMPRESA_NOT_FOUND')
  })
})

describe('alcance D1: sede del workflow vs sede del usuario', () => {
  beforeEach(() => {
    mocks.prisma.userCapabilityGrant.findFirst.mockReset()
    mocks.prisma.sedeMembership.findUnique.mockReset()
    mocks.prisma.userCapabilityGrant.findFirst.mockResolvedValue(null)
    mocks.prisma.sedeMembership.findUnique.mockResolvedValue(null)
  })

  it('workflow de empresa (sedeId null) exige alcance EMPRESA', async () => {
    await expectAuthzError(
      assertWorkflowScopeAccess({ workflow: { sedeId: null }, access, action: 'EXECUTE' }),
      'WORKFLOW_SCOPE_EMPRESA_REQUIRED',
    )
  })

  it('un ADMIN de sede tiene alcance EMPRESA', async () => {
    await expect(assertWorkflowScopeAccess({ workflow: { sedeId: null }, access: adminAccess })).resolves.toEqual({
      empresaScope: true,
    })
  })

  it('un grant v2 EMPRESA habilita el workflow de empresa', async () => {
    mocks.prisma.userCapabilityGrant.findFirst.mockResolvedValue({ id: 'grant-1' })
    await expect(assertWorkflowScopeAccess({ workflow: { sedeId: null }, access, action: 'EXECUTE' })).resolves.toEqual({
      empresaScope: true,
    })
  })

  it('workflow de la misma sede se permite', async () => {
    await expect(assertWorkflowScopeAccess({ workflow: { sedeId: 'sede-1' }, access })).resolves.toEqual({
      empresaScope: false,
    })
  })

  it('ejecución desde otra sede sin autorización se rechaza', async () => {
    await expectAuthzError(
      assertWorkflowScopeAccess({ workflow: { sedeId: 'sede-2' }, access, action: 'EXECUTE' }),
      'WORKFLOW_SEDE_FORBIDDEN',
    )
  })

  it('otra sede se permite si el usuario pertenece a ella', async () => {
    mocks.prisma.sedeMembership.findUnique.mockResolvedValue({ sedeId: 'sede-2' })
    await expect(assertWorkflowScopeAccess({ workflow: { sedeId: 'sede-2' }, access })).resolves.toEqual({
      empresaScope: false,
    })
  })

  it('otra sede se permite con alcance EMPRESA (autorización explícita)', async () => {
    mocks.prisma.userCapabilityGrant.findFirst.mockResolvedValue({ id: 'grant-1' })
    await expect(assertWorkflowScopeAccess({ workflow: { sedeId: 'sede-2' }, access })).resolves.toEqual({
      empresaScope: true,
    })
  })

  it('resolveRunSede prioriza la sede del workflow y nunca usa el payload', () => {
    const userActor = { kind: 'USER' as const, userId: 'user-1' }
    expect(resolveRunSede({ workflowSedeId: 'sede-9', actor: userActor, userSedeId: 'sede-1' })).toEqual({
      sedeId: 'sede-9',
      source: 'WORKFLOW',
    })
    expect(resolveRunSede({ workflowSedeId: null, actor: userActor, userSedeId: 'sede-1' })).toEqual({
      sedeId: 'sede-1',
      source: 'USER',
    })
    expect(resolveRunSede({ workflowSedeId: null, actor: { kind: 'SYSTEM' }, userSedeId: 'sede-1' })).toEqual({
      sedeId: null,
      source: 'SYSTEM',
    })
  })

  it('filterWorkflowsByScope oculta workflows de empresa y de otras sedes sin alcance', async () => {
    const workflows = [
      { id: 'empresa', sedeId: null },
      { id: 'propia', sedeId: 'sede-1' },
      { id: 'ajena', sedeId: 'sede-2' },
    ]
    mocks.prisma.sedeMembership.findMany.mockResolvedValue([{ sedeId: 'sede-1' }])

    const visible = await filterWorkflowsByScope(workflows, access)
    expect(visible.map((item) => item.id)).toEqual(['propia'])

    mocks.prisma.sedeMembership.findMany.mockResolvedValue([{ sedeId: 'sede-1' }, { sedeId: 'sede-2' }])
    const visibleTwo = await filterWorkflowsByScope(workflows, access)
    expect(visibleTwo.map((item) => item.id)).toEqual(['propia', 'ajena'])

    const all = await filterWorkflowsByScope(workflows, adminAccess)
    expect(all).toHaveLength(3)
  })

  it('resolveCreateWorkflowSede: por defecto la sede activa; empresa exige alcance', async () => {
    await expect(resolveCreateWorkflowSede({ requested: undefined, access })).resolves.toBe('sede-1')
    await expectAuthzError(resolveCreateWorkflowSede({ requested: null, access }), 'WORKFLOW_SCOPE_EMPRESA_REQUIRED')
    await expect(resolveCreateWorkflowSede({ requested: null, access: adminAccess })).resolves.toBeNull()

    mocks.prisma.sede.findFirst.mockResolvedValue(null)
    await expectAuthzError(resolveCreateWorkflowSede({ requested: 'sede-otra', access }), 'WORKFLOW_SEDE_FORBIDDEN')

    mocks.prisma.sede.findFirst.mockResolvedValue({ id: 'sede-2' })
    await expectAuthzError(resolveCreateWorkflowSede({ requested: 'sede-2', access }), 'WORKFLOW_SEDE_FORBIDDEN')

    mocks.prisma.sedeMembership.findUnique.mockResolvedValue({ sedeId: 'sede-2' })
    await expect(resolveCreateWorkflowSede({ requested: 'sede-2', access })).resolves.toBe('sede-2')
  })
})

describe('capacidades por operación', () => {
  const definition = {
    nodes: [
      { id: 'n1', kind: 'ACTION', label: 'lead', config: { action: 'create_lead' } },
      { id: 'n2', kind: 'ACTION', label: 'mail', config: { action: 'send_email' } },
    ],
    edges: [],
    variables: {},
  }

  beforeEach(() => {
    mocks.canAccessCapability.mockReset()
  })

  it('SYSTEM permite las operaciones declaradas en su lista explícita', async () => {
    await expect(assertOperationCapabilities({ definition, actor: { kind: 'SYSTEM' } })).resolves.toBeUndefined()
    expect(mocks.canAccessCapability).not.toHaveBeenCalled()
  })

  it('USER exige la capacidad RBAC de cada operación', async () => {
    mocks.canAccessCapability.mockResolvedValue({ ok: true })
    await expect(
      assertOperationCapabilities({ definition, actor: { kind: 'USER', userId: 'user-1' }, access }),
    ).resolves.toBeUndefined()

    expect(mocks.canAccessCapability).toHaveBeenCalledWith({
      domain: 'CAPTACION',
      subdomain: 'LEADS',
      action: 'CREATE',
      scope: 'SEDE',
      sedeId: 'sede-1',
    })
    expect(mocks.canAccessCapability).toHaveBeenCalledWith({
      domain: 'CAPTACION',
      subdomain: 'CHANNELS',
      action: 'EXECUTE',
      scope: 'SEDE',
      sedeId: 'sede-1',
    })
  })

  it('USER sin la capacidad recibe CAPABILITY_DENIED con la capacidad', async () => {
    mocks.canAccessCapability.mockResolvedValue({ ok: false })
    const promise = assertOperationCapabilities({
      definition,
      actor: { kind: 'USER', userId: 'user-1' },
      access,
    })
    await expect(promise).rejects.toMatchObject({ code: 'CAPABILITY_DENIED', capability: 'CAPTACION.LEADS.CREATE' })
  })

  it('una definición sin operaciones no exige capacidades', async () => {
    await expect(
      assertOperationCapabilities({
        definition: { nodes: [], edges: [], variables: {} },
        actor: { kind: 'USER', userId: 'u' },
        access,
      }),
    ).resolves.toBeUndefined()
    expect(mocks.canAccessCapability).not.toHaveBeenCalled()
  })
})
