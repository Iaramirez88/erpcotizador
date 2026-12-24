import { NextResponse } from 'next/server'
import type { Prisma, WorkflowStatus } from '@prisma/client'
import { prisma } from '@/lib/prisma'
import { requireCapabilityAccess } from '@/lib/api-rbac'
import { normalizeString } from '@/lib/crm'
import {
  buildWorkflowWebhookUrl,
  parseWorkflowDefinitionJson,
  parseWorkflowTriggerJson,
  WORKFLOW_STATUSES,
  asRecord,
} from '@/lib/workflows/definition'
import {
  maskWorkflowDefinitionSecrets,
  maskWorkflowTriggerSecrets,
  encryptWorkflowDefinitionSecrets,
  encryptWorkflowTriggerSecrets,
} from '@/lib/workflows/secrets'
import {
  assertOperationCapabilities,
  filterWorkflowsByScope,
  resolveCreateWorkflowSede,
  toWorkflowScopeAccess,
} from '@/lib/workflows/authz'
import { validateWorkflowDefinition, validateWorkflowTrigger } from '@/lib/workflows/validation'
import { workflowErrorResponse, isWorkflowHandledError } from '@/lib/workflows/http'

export const runtime = 'nodejs'

export async function GET(request: Request) {
  try {
    const access = await requireCapabilityAccess({
      domain: 'CAPTACION',
      subdomain: 'WORKFLOWS',
      action: 'READ',
      scope: 'SEDE',
    })
    if (!access.ok) return access.response

    const scopeAccess = toWorkflowScopeAccess(access)
    const workflows = await prisma.workflow.findMany({
      where: { empresaId: access.empresaId },
      orderBy: [{ status: 'asc' }, { createdAt: 'desc' }],
      include: { _count: { select: { runs: true } } },
    })
    const visible = await filterWorkflowsByScope(workflows, scopeAccess)

    const origin =
      request.headers.get('origin')?.trim() ||
      process.env.APP_URL?.trim() ||
      process.env.NEXTAUTH_URL?.trim() ||
      ''

    return NextResponse.json({
      success: true,
      data: visible.map((workflow) => ({
        ...workflow,
        webhookUrl: origin
          ? buildWorkflowWebhookUrl(origin, workflow.webhookToken)
          : null,
        trigger: maskWorkflowTriggerSecrets(parseWorkflowTriggerJson(workflow.triggerJson)),
        definition: maskWorkflowDefinitionSecrets(parseWorkflowDefinitionJson(workflow.definitionJson)),
      })),
    })
  } catch (error) {
    if (isWorkflowHandledError(error)) return workflowErrorResponse(error)
    console.error('Error listando workflows:', error)
    return NextResponse.json({ error: 'Error listando workflows' }, { status: 500 })
  }
}

export async function POST(request: Request) {
  try {
    const access = await requireCapabilityAccess({
      domain: 'CAPTACION',
      subdomain: 'WORKFLOWS',
      action: 'CREATE',
      scope: 'SEDE',
    })
    if (!access.ok) return access.response

    const scopeAccess = toWorkflowScopeAccess(access)
    const body = (await request.json().catch(() => null)) as Record<string, unknown> | null
    const name = normalizeString(body?.name)
    const description = normalizeString(body?.description)
    const statusRaw = normalizeString(body?.status).toUpperCase() as WorkflowStatus
    const status: WorkflowStatus = (WORKFLOW_STATUSES as readonly string[]).includes(statusRaw) ? statusRaw : 'DRAFT'

    if (!name) return NextResponse.json({ error: 'name es requerido' }, { status: 400 })

    const rawTrigger = body?.triggerJson ?? body?.trigger
    const rawDefinition = body?.definitionJson ?? body?.definition
    // F1: validación estricta (no se degrada silenciosamente al guardar).
    const trigger = validateWorkflowTrigger(rawTrigger)
    const definition = validateWorkflowDefinition(rawDefinition)

    // D1: sede por defecto = sede activa; empresa (null) o sede ajena exigen permiso.
    const sedeId = await resolveCreateWorkflowSede({ requested: body?.sedeId, access: scopeAccess })

    // P1: si se crea ya publicado, validar capacidades de las operaciones.
    const publishing = status === 'ACTIVE'
    if (publishing) {
      await assertOperationCapabilities({
        definition: rawDefinition,
        actor: { kind: 'USER', userId: access.userId },
        access: scopeAccess,
      })
    }

    // D7: secretos cifrados antes de guardar (lanza si falta la clave).
    const mergedTrigger = { ...(asRecord(rawTrigger) ?? {}), ...trigger }
    const encryptedTrigger = encryptWorkflowTriggerSecrets(mergedTrigger)
    const encryptedDefinition = encryptWorkflowDefinitionSecrets(definition)

    const created = await prisma.workflow.create({
      data: {
        empresaId: access.empresaId,
        sedeId,
        name,
        description: description || null,
        status,
        triggerJson: encryptedTrigger as unknown as Prisma.InputJsonValue,
        definitionJson: encryptedDefinition as unknown as Prisma.InputJsonValue,
        createdById: access.userId,
        publishedById: publishing ? access.userId : null,
        publishedAt: publishing ? new Date() : null,
      },
    })

    return NextResponse.json(
      {
        success: true,
        data: {
          ...created,
          triggerJson: maskWorkflowTriggerSecrets(created.triggerJson),
          definitionJson: maskWorkflowDefinitionSecrets(created.definitionJson),
          trigger: maskWorkflowTriggerSecrets(parseWorkflowTriggerJson(created.triggerJson)),
          definition: maskWorkflowDefinitionSecrets(parseWorkflowDefinitionJson(created.definitionJson)),
        },
      },
      { status: 201 },
    )
  } catch (error) {
    if (isWorkflowHandledError(error)) return workflowErrorResponse(error)
    console.error('Error creando workflow:', error)
    return NextResponse.json({ error: 'Error creando workflow' }, { status: 500 })
  }
}
