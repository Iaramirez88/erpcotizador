import { NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { requireCapabilityAccess } from '@/lib/api-rbac'
import { assertWorkflowScopeAccess, toWorkflowScopeAccess } from '@/lib/workflows/authz'
import { workflowErrorResponse, isWorkflowHandledError } from '@/lib/workflows/http'

export const runtime = 'nodejs'

/**
 * Cancela un run en `WAITING` o `RUNNING` (F4).
 *
 * El run no se elimina: se marca `CANCELED` con `canceledAt`/`canceledById`, y
 * el resume/cron lo ignora (solo reanudan `WAITING`).
 */
export async function POST(_: Request, context: { params: Promise<{ runId: string }> }) {
  try {
    const access = await requireCapabilityAccess({
      domain: 'CAPTACION',
      subdomain: 'WORKFLOWS',
      action: 'EXECUTE',
      scope: 'SEDE',
    })
    if (!access.ok) return access.response

    const { runId } = await context.params
    const run = await prisma.workflowRun.findFirst({
      where: { id: runId, empresaId: access.empresaId },
      include: { workflow: { select: { name: true, sedeId: true } } },
    })
    if (!run) return NextResponse.json({ error: 'Ejecución no encontrada' }, { status: 404 })

    await assertWorkflowScopeAccess({
      workflow: run.workflow,
      access: toWorkflowScopeAccess(access),
      action: 'EXECUTE',
    })

    const updated = await prisma.workflowRun.updateMany({
      where: { id: run.id, status: { in: ['WAITING', 'RUNNING'] } },
      data: { status: 'CANCELED', canceledAt: new Date(), canceledById: access.userId, finishedAt: new Date() },
    })

    return NextResponse.json({
      success: true,
      data: { id: run.id, canceled: updated.count > 0 },
    })
  } catch (error) {
    if (isWorkflowHandledError(error)) return workflowErrorResponse(error)
    console.error('Error cancelando ejecución:', error)
    return NextResponse.json({ error: 'Error cancelando ejecución' }, { status: 500 })
  }
}
