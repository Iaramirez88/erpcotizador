import { prisma } from '@/lib/prisma'
import { isModuleEnabledForEmpresa } from '@/lib/plan-modules'
import { canAccessCapability } from '@/lib/api-rbac'
import {
  formatCapabilityId,
  listDefinitionCapabilities,
  WORKFLOW_SYSTEM_ACTOR_CAPABILITIES,
} from '@/lib/workflows/capabilities'

export { WORKFLOW_SYSTEM_ACTOR_CAPABILITIES }
import type { ModuleKey, WorkflowTriggerKind } from '@prisma/client'

/**
 * Autorización del módulo Workflows (F0, P1 y D1).
 *
 * Tres sujetos distintos:
 *  - creador: `Workflow.createdById`
 *  - publicador: `Workflow.publishedById` (se valida al pasar a ACTIVE)
 *  - actor del run: `WorkflowRun.actorKind` (`USER` en MANUAL, `SYSTEM` en
 *    WEBHOOK/CRON/EVENT) + `actorUserId`.
 */

export type WorkflowAuthzErrorCode =
  | 'EMPRESA_NOT_FOUND'
  | 'PLAN_EXPIRED'
  | 'MODULE_DISABLED'
  | 'WORKFLOW_SCOPE_EMPRESA_REQUIRED'
  | 'WORKFLOW_SEDE_FORBIDDEN'
  | 'USER_INVALID'
  | 'USER_OUT_OF_EMPRESA'
  | 'USER_OUT_OF_SEDE'
  | 'ACTOR_INVALID'
  | 'CAPABILITY_DENIED'
  | 'SYSTEM_CAPABILITY_DENIED'

export class WorkflowAuthzError extends Error {
  readonly code: WorkflowAuthzErrorCode
  readonly status: number
  readonly capability?: string

  constructor(code: WorkflowAuthzErrorCode, message: string, options?: { status?: number; capability?: string }) {
    super(message)
    this.name = 'WorkflowAuthzError'
    this.code = code
    this.status = options?.status ?? 403
    this.capability = options?.capability
  }
}

export type WorkflowActor = { kind: 'USER'; userId: string } | { kind: 'SYSTEM' }

export function actorForTrigger(args: {
  triggerKind: WorkflowTriggerKind
  userId?: string | null
}): WorkflowActor {
  if (args.triggerKind === 'MANUAL') {
    if (!args.userId) {
      throw new WorkflowAuthzError('ACTOR_INVALID', 'La ejecución manual requiere un usuario autenticado.', { status: 401 })
    }
    return { kind: 'USER', userId: args.userId }
  }
  return { kind: 'SYSTEM' }
}

export type WorkflowScopeAccess = {
  userId: string
  empresaId: string
  sedeId: string
  membershipRole: string | null
  isSystemSuperAdmin: boolean
}

/** Valida que el usuario exista, esté activo y pertenezca a la empresa (y sede, si aplica). */
export async function assertUserInEmpresaSede(args: {
  userId: string
  empresaId: string
  sedeId?: string | null
}): Promise<{ id: string; empresaId: string | null }> {
  const userId = args.userId?.trim()
  if (!userId) {
    throw new WorkflowAuthzError('USER_INVALID', 'Falta el usuario responsable de la operación.', { status: 422 })
  }

  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { id: true, empresaId: true, suspendedAt: true },
  })

  if (!user || user.suspendedAt) {
    throw new WorkflowAuthzError('USER_INVALID', 'El usuario indicado no existe o está suspendido.', { status: 422 })
  }
  if (user.empresaId !== args.empresaId) {
    throw new WorkflowAuthzError('USER_OUT_OF_EMPRESA', 'El usuario indicado no pertenece a la empresa del workflow.', {
      status: 422,
    })
  }

  if (args.sedeId) {
    const membership = await prisma.sedeMembership.findUnique({
      where: { sedeId_userId: { sedeId: args.sedeId, userId: user.id } },
      select: { sedeId: true },
    })
    if (!membership) {
      throw new WorkflowAuthzError('USER_OUT_OF_SEDE', 'El usuario indicado no pertenece a la sede del workflow.', {
        status: 422,
      })
    }
  }

  return { id: user.id, empresaId: user.empresaId }
}

/** Gating de módulo y vigencia del plan antes de crear/ejecutar un run. */
export async function assertEmpresaPuedeEjecutar(args: {
  empresaId: string
  modules?: ModuleKey[]
}): Promise<void> {
  const modules = args.modules?.length ? args.modules : (['CRM'] as ModuleKey[])
  const empresa = await prisma.empresa.findUnique({
    where: { id: args.empresaId },
    select: { planValidUntil: true },
  })
  if (!empresa) {
    throw new WorkflowAuthzError('EMPRESA_NOT_FOUND', 'La empresa del workflow no existe.', { status: 404 })
  }
  if (empresa.planValidUntil && empresa.planValidUntil.getTime() < Date.now()) {
    throw new WorkflowAuthzError('PLAN_EXPIRED', 'El plan de la empresa no está vigente; no se pueden ejecutar automatizaciones.')
  }
  for (const moduleKey of modules) {
    const enabled = await isModuleEnabledForEmpresa({ empresaId: args.empresaId, module: moduleKey })
    if (!enabled) {
      throw new WorkflowAuthzError(
        'MODULE_DISABLED',
        `El módulo ${moduleKey} no está habilitado para esta empresa; no se pueden ejecutar automatizaciones.`,
      )
    }
  }
}

/** ¿El usuario tiene alcance EMPRESA para administrar/ejecutar workflows? */
export async function hasEmpresaWorkflowScope(access: WorkflowScopeAccess, action = 'UPDATE'): Promise<boolean> {
  if (access.isSystemSuperAdmin) return true
  if (access.membershipRole === 'ADMIN') return true

  const grant = await prisma.userCapabilityGrant.findFirst({
    where: {
      empresaId: access.empresaId,
      userId: access.userId,
      domain: 'CAPTACION',
      subdomain: 'WORKFLOWS',
      action,
      allowed: true,
      scopeType: 'EMPRESA',
      OR: [{ scopeValue: null }, { scopeValue: access.empresaId }],
    },
    select: { id: true },
  })
  return Boolean(grant)
}

/**
 * Regla D1: workflow de empresa (`sedeId = null`) exige alcance EMPRESA;
 * workflow de sede exige acceso a esa sede o alcance EMPRESA (autorización
 * explícita). Desde otra sede sin esa autorización se rechaza.
 */
export async function assertWorkflowScopeAccess(args: {
  workflow: { sedeId: string | null }
  access: WorkflowScopeAccess
  action?: 'READ' | 'CREATE' | 'UPDATE' | 'DELETE' | 'EXECUTE'
}): Promise<{ empresaScope: boolean }> {
  const empresaScope = await hasEmpresaWorkflowScope(args.access, args.action ?? 'UPDATE')

  if (args.workflow.sedeId === null) {
    if (!empresaScope) {
      throw new WorkflowAuthzError(
        'WORKFLOW_SCOPE_EMPRESA_REQUIRED',
        'Este workflow pertenece a toda la empresa. Necesitas alcance EMPRESA para administrarlo o ejecutarlo.',
      )
    }
    return { empresaScope }
  }

  if (args.workflow.sedeId === args.access.sedeId) return { empresaScope }
  if (empresaScope) return { empresaScope }

  const membership = await prisma.sedeMembership.findUnique({
    where: { sedeId_userId: { sedeId: args.workflow.sedeId, userId: args.access.userId } },
    select: { sedeId: true },
  })
  if (membership) return { empresaScope }

  throw new WorkflowAuthzError(
    'WORKFLOW_SEDE_FORBIDDEN',
    'El workflow pertenece a otra sede. Se requiere autorización explícita para administrarlo o ejecutarlo.',
  )
}

/**
 * Filtra una lista de workflows según la regla D1 (para GET de listado).
 * Con alcance EMPRESA se ven todos (empresa y sedes); sin él, solo los de las
 * sedes a las que el usuario pertenece. Los workflows de empresa (`sedeId = null`)
 * nunca aparecen sin alcance EMPRESA.
 */
export async function filterWorkflowsByScope<T extends { sedeId: string | null }>(
  workflows: T[],
  access: WorkflowScopeAccess,
): Promise<T[]> {
  const empresaScope = await hasEmpresaWorkflowScope(access, 'READ')
  if (empresaScope) return workflows

  const memberships = await prisma.sedeMembership.findMany({
    where: { userId: access.userId, sede: { empresaId: access.empresaId } },
    select: { sedeId: true },
  })
  const allowedSedes = new Set<string>(memberships.map((row) => row.sedeId))
  allowedSedes.add(access.sedeId)

  return workflows.filter((workflow) => workflow.sedeId !== null && allowedSedes.has(workflow.sedeId))
}

export function toWorkflowScopeAccess(access: {
  userId: string
  empresaId: string
  sedeId: string
  membershipRole: string | null
  isSystemSuperAdmin: boolean
}): WorkflowScopeAccess {
  return {
    userId: access.userId,
    empresaId: access.empresaId,
    sedeId: access.sedeId,
    membershipRole: access.membershipRole,
    isSystemSuperAdmin: access.isSystemSuperAdmin,
  }
}

/**
 * Sede para crear un workflow: por defecto la sede activa del usuario;
 * `null` (workflow de empresa) exige alcance EMPRESA; una sede distinta exige
 * pertenecer a ella o tener alcance EMPRESA.
 */
export async function resolveCreateWorkflowSede(args: {
  requested: unknown
  access: WorkflowScopeAccess
}): Promise<string | null> {
  const { access } = args
  const requested = args.requested

  if (requested === undefined) return access.sedeId

  if (requested === null || requested === '') {
    const empresaScope = await hasEmpresaWorkflowScope(access, 'CREATE')
    if (!empresaScope) {
      throw new WorkflowAuthzError(
        'WORKFLOW_SCOPE_EMPRESA_REQUIRED',
        'Para crear un workflow de toda la empresa necesitas alcance EMPRESA.',
      )
    }
    return null
  }

  const sedeId = typeof requested === 'string' ? requested.trim() : ''
  if (!sedeId) {
    throw new WorkflowAuthzError('WORKFLOW_SEDE_FORBIDDEN', 'La sede indicada no es válida.')
  }

  const sede = await prisma.sede.findFirst({
    where: { id: sedeId, empresaId: access.empresaId },
    select: { id: true },
  })
  if (!sede) {
    throw new WorkflowAuthzError('WORKFLOW_SEDE_FORBIDDEN', 'La sede indicada no pertenece a esta empresa.')
  }

  if (sedeId === access.sedeId) return sedeId

  const empresaScope = await hasEmpresaWorkflowScope(access, 'CREATE')
  if (empresaScope) return sedeId

  const membership = await prisma.sedeMembership.findUnique({
    where: { sedeId_userId: { sedeId, userId: access.userId } },
    select: { sedeId: true },
  })
  if (membership) return sedeId

  throw new WorkflowAuthzError('WORKFLOW_SEDE_FORBIDDEN', 'No tienes acceso a la sede indicada.')
}

export type RunSedeResolution = {
  sedeId: string | null
  source: 'WORKFLOW' | 'USER' | 'SYSTEM' | 'NONE'
}

/**
 * Sede efectiva del run (D1). El `sedeId` del payload/trigger NUNCA se usa:
 * manda la sede del workflow; si es de empresa, la sede del usuario en MANUAL.
 */
export function resolveRunSede(args: {
  workflowSedeId: string | null
  actor: WorkflowActor
  userSedeId?: string | null
}): RunSedeResolution {
  if (args.workflowSedeId) return { sedeId: args.workflowSedeId, source: 'WORKFLOW' }
  if (args.actor.kind === 'USER' && args.userSedeId) return { sedeId: args.userSedeId, source: 'USER' }
  return { sedeId: null, source: args.actor.kind === 'SYSTEM' ? 'SYSTEM' : 'NONE' }
}

/**
 * Capacidades exigidas por las operaciones de la definición.
 * - `USER` (MANUAL o publicación): se consulta RBAC v2 para el usuario.
 * - `SYSTEM`: solo se admite lo declarado en `WORKFLOW_SYSTEM_ACTOR_CAPABILITIES`.
 */
export async function assertOperationCapabilities(args: {
  definition: unknown
  actor: WorkflowActor
  access?: WorkflowScopeAccess | null
}): Promise<void> {
  const capabilities = listDefinitionCapabilities(args.definition)

  for (const capability of capabilities) {
    const capabilityId = formatCapabilityId(capability)

    if (args.actor.kind === 'SYSTEM') {
      if (!WORKFLOW_SYSTEM_ACTOR_CAPABILITIES.includes(capabilityId)) {
        throw new WorkflowAuthzError(
          'SYSTEM_CAPABILITY_DENIED',
          `El actor de sistema no está autorizado para la operación ${capabilityId}.`,
          { capability: capabilityId },
        )
      }
      continue
    }

    if (!args.access) {
      throw new WorkflowAuthzError('CAPABILITY_DENIED', `Falta contexto de permisos para la operación ${capabilityId}.`, {
        capability: capabilityId,
      })
    }

    const result = await canAccessCapability({
      domain: capability.domain,
      subdomain: capability.subdomain,
      action: capability.action,
      scope: 'SEDE',
      sedeId: args.access.sedeId,
    })
    if (!result.ok) {
      throw new WorkflowAuthzError(
        'CAPABILITY_DENIED',
        `No tienes permiso para usar la operación ${capabilityId} en este workflow.`,
        { capability: capabilityId },
      )
    }
  }
}