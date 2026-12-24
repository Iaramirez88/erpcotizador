import { NextResponse } from 'next/server'
import crypto from 'node:crypto'
import type { Prisma, WorkflowStatus } from '@prisma/client'
import { prisma } from '@/lib/prisma'
import { requireCapabilityAccess } from '@/lib/api-rbac'
import { normalizeString } from '@/lib/crm'
import {
  asRecord,
  parseWorkflowDefinitionJson,
  parseWorkflowTriggerJson,
  WORKFLOW_STATUSES,
} from '@/lib/workflows/definition'
import {
  encryptWorkflowDefinitionSecrets,
  encryptWorkflowTriggerSecrets,
  maskWorkflowDefinitionSecrets,
  maskWorkflowTriggerSecrets,
  preserveMaskedDefinitionSecrets,
  preserveMaskedTriggerSecrets,
} from '@/lib/workflows/secrets'
import {
  assertOperationCapabilities,
  assertWorkflowScopeAccess,
  toWorkflowScopeAccess,
} from '@/lib/workflows/authz'
import { validateWorkflowDefinition, validateWorkflowTrigger } from '@/lib/workflows/validation'
import { workflowErrorResponse, isWorkflowHandledError } from '@/lib/workflows/http'

export const runtime = 'nodejs'

type RouteContext = { params: Promise<{ id: string }> }

export async function GET(_: Request, context: RouteContext) {
  try {
    const access = await requireCapabilityAccess({
      domain: 'CAPTACION',
      subdomain: 'WORKFLOWS',
      action: 'READ',
      scope: 'SEDE',
    })
    if (!access.ok) return access.response

    const { id } = await context.params
    const workflow = await prisma.workflow.findFirst({
      where: { id, empresaId: access.empresaId },
      include: { runs: { orderBy: { startedAt: 'desc' }, take: 10 } },
    })
    if (!workflow) return NextResponse.json({ error: 'Workflow no encontrado' }, { status: 404 })

    await assertWorkflowScopeAccess({ workflow, access: toWorkflowScopeAccess(access), action: 'READ' })

    return NextResponse.json({
      success: true,
      data: {
        ...workflow,
        trigger: maskWorkflowTriggerSecrets(parseWorkflowTriggerJson(workflow.triggerJson)),
        definition: maskWorkflowDefinitionSecrets(parseWorkflowDefinitionJson(workflow.definitionJson)),
      },
    })
  } catch (error) {
    if (isWorkflowHandledError(error)) return workflowErrorResponse(error)
    console.error('Error obteniendo workflow:', error)
    return NextResponse.json({ error: 'Error obteniendo workflow' }, { status: 500 })
  }
}

export async function PATCH(request: Request, context: RouteContext) {
  try {
    const access = await requireCapabilityAccess({
      domain: 'CAPTACION',
      subdomain: 'WORKFLOWS',
      action: 'UPDATE',
      scope: 'SEDE',
    })
    if (!access.ok) return access.response

    const scopeAccess = toWorkflowScopeAccess(access)
    const { id } = await context.params
    const existing = await prisma.workflow.findFirst({ where: { id, empresaId: access.empresaId } })
    if (!existing) return NextResponse.json({ error: 'Workflow no encontrado' }, { status: 404 })

    await assertWorkflowScopeAccess({ workflow: existing, access: scopeAccess, action: 'UPDATE' })

    const body = (await request.json().catch(() => null)) as Record<string, unknown> | null
    const data: Prisma.WorkflowUpdateInput = {}
    let nextDefinitionRaw: unknown = existing.definitionJson

    if (body?.name !== undefined) data.name = normalizeString(body.name)
    if (body?.description !== undefined) data.description = normalizeString(body.description) || null

    if (body?.definitionJson !== undefined || body?.definition !== undefined) {
      const rawIncoming = body?.definitionJson ?? body?.definition
      // PATCH con `••••••` conserva el secreto cifrado almacenado.
      const preserved = preserveMaskedDefinitionSecrets(rawIncoming, existing.definitionJson)
      // F1: validación estricta (no se degrada silenciosamente al guardar).
      const normalized = validateWorkflowDefinition(preserved)
      nextDefinitionRaw = normalized
      data.definitionJson = encryptWorkflowDefinitionSecrets(normalized) as unknown as Prisma.InputJsonValue
    }

    if (body?.triggerJson !== undefined || body?.trigger !== undefined) {
      const rawIncoming = body?.triggerJson ?? body?.trigger
      const preserved = preserveMaskedTriggerSecrets(rawIncoming, existing.triggerJson)
      const normalized = { ...(asRecord(preserved) ?? {}), ...validateWorkflowTrigger(preserved) }
      data.triggerJson = encryptWorkflowTriggerSecrets(normalized) as unknown as Prisma.InputJsonValue
    }

    let nextStatus: WorkflowStatus = existing.status
    if (body?.status !== undefined) {
      const statusRaw = normalizeString(body.status).toUpperCase() as WorkflowStatus
      nextStatus = (WORKFLOW_STATUSES as readonly string[]).includes(statusRaw) ? statusRaw : existing.status
      data.status = nextStatus
    }

    // F7: al pasar a TESTING se genera el token de pruebas (si no existe).
    if (nextStatus === 'TESTING' && !existing.webhookTestToken) {
      data.webhookTestToken = crypto.randomBytes(24).toString('hex')
    }

    // P1: publicar (o cambiar la definición de un workflow activo) valida las
    // capacidades de las operaciones y registra quién publicó.
    const statusChanged = nextStatus !== existing.status
    const definitionChanged = data.definitionJson !== undefined
    if (nextStatus === 'ACTIVE' && (statusChanged || definitionChanged)) {
      await assertOperationCapabilities({
        definition: nextDefinitionRaw,
        actor: { kind: 'USER', userId: access.userId },
        access: scopeAccess,
      })
      data.publishedById = access.userId
      data.publishedAt = new Date()
    }

    const updated = await prisma.workflow.update({ where: { id }, data })

    return NextResponse.json({
      success: true,
      data: {
        ...updated,
        triggerJson: maskWorkflowTriggerSecrets(updated.triggerJson),
        definitionJson: maskWorkflowDefinitionSecrets(updated.definitionJson),
        trigger: maskWorkflowTriggerSecrets(parseWorkflowTriggerJson(updated.triggerJson)),
        definition: maskWorkflowDefinitionSecrets(parseWorkflowDefinitionJson(updated.definitionJson)),
      },
    })
  } catch (error) {
    if (isWorkflowHandledError(error)) return workflowErrorResponse(error)
    console.error('Error actualizando workflow:', error)
    return NextResponse.json({ error: 'Error actualizando workflow' }, { status: 500 })
  }
}

export async function DELETE(_: Request, context: RouteContext) {
  try {
    const access = await requireCapabilityAccess({
      domain: 'CAPTACION',
      subdomain: 'WORKFLOWS',
      action: 'DELETE',
      scope: 'SEDE',
    })
    if (!access.ok) return access.response

    const { id } = await context.params
    const existing = await prisma.workflow.findFirst({ where: { id, empresaId: access.empresaId } })
    if (!existing) return NextResponse.json({ error: 'Workflow no encontrado' }, { status: 404 })

    await assertWorkflowScopeAccess({ workflow: existing, access: toWorkflowScopeAccess(access), action: 'DELETE' })

    await prisma.workflow.delete({ where: { id } })

    return NextResponse.json({ success: true, data: { id } })
  } catch (error) {
    if (isWorkflowHandledError(error)) return workflowErrorResponse(error)
    console.error('Error eliminando workflow:', error)
    return NextResponse.json({ error: 'Error eliminando workflow' }, { status: 500 })
  }
}