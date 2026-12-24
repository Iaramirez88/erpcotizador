import { NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { requireCapabilityAccess } from '@/lib/api-rbac'
import { assertOperationCapabilities, assertWorkflowScopeAccess, toWorkflowScopeAccess } from '@/lib/workflows/authz'
import { validateWorkflowDefinition, validateWorkflowTrigger } from '@/lib/workflows/validation'
import { workflowErrorResponse, isWorkflowHandledError } from '@/lib/workflows/http'

export const runtime = 'nodejs'

/**
 * Publica un workflow (F7): crea un `WorkflowVersion` (PUBLISHED), valida
 * capacidades y deja el workflow en `ACTIVE` con `publishedVersionId`.
 */
export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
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
    const workflow = await prisma.workflow.findFirst({ where: { id, empresaId: access.empresaId } })
    if (!workflow) return NextResponse.json({ error: 'Workflow no encontrado' }, { status: 404 })

    await assertWorkflowScopeAccess({ workflow, access: scopeAccess, action: 'UPDATE' })

    // Validación estricta antes de publicar (no se publica nada inválido).
    validateWorkflowDefinition(workflow.definitionJson)
    validateWorkflowTrigger(workflow.triggerJson)
    await assertOperationCapabilities({
      definition: workflow.definitionJson,
      actor: { kind: 'USER', userId: access.userId },
      access: scopeAccess,
    })

    const body = (await request.json().catch(() => null)) as { changelog?: string } | null
    const changelog = typeof body?.changelog === 'string' && body.changelog.trim() ? body.changelog.trim() : null

    const latest = await prisma.workflowVersion.findFirst({
      where: { workflowId: id },
      orderBy: { version: 'desc' },
      select: { version: true },
    })
    const version = (latest?.version ?? 0) + 1

    const created = await prisma.workflowVersion.create({
      data: {
        empresaId: access.empresaId,
        workflowId: id,
        version,
        status: 'PUBLISHED',
        definitionJson: workflow.definitionJson as never,
        triggerJson: workflow.triggerJson as never,
        changelog,
        createdById: access.userId,
        publishedAt: new Date(),
      },
    })

    await prisma.workflow.update({
      where: { id },
      data: {
        publishedVersionId: created.id,
        publishedById: access.userId,
        publishedAt: new Date(),
        status: 'ACTIVE',
      },
    })

    return NextResponse.json({ success: true, data: created }, { status: 201 })
  } catch (error) {
    if (isWorkflowHandledError(error)) return workflowErrorResponse(error)
    console.error('Error publicando workflow:', error)
    return NextResponse.json({ error: 'Error publicando workflow' }, { status: 500 })
  }
}
