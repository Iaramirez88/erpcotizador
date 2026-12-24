import { NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { requireCapabilityAccess } from '@/lib/api-rbac'
import { resumeWorkflowRun } from '@/lib/workflows'
import { assertWorkflowScopeAccess, toWorkflowScopeAccess } from '@/lib/workflows/authz'
import { workflowErrorResponse, isWorkflowHandledError } from '@/lib/workflows/http'

export const runtime = 'nodejs'

/**
 * Reanuda un run en espera (F4/F8):
 * - `WAITING` con `resumeAt <= now` (espera persistente de DELAY / worker).
 * - `WAITING` con `resumeAt = null` (pausa de depuración paso a paso).
 *
 * Body opcional: `{ stopAfterNodeId?, stepByStep? }`. En una pausa de debug,
 * sin opciones avanza un solo paso (`stepByStep: true`).
 */
export async function POST(request: Request, context: { params: Promise<{ runId: string }> }) {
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

    if (run.status !== 'WAITING') {
      return NextResponse.json(
        { success: false, error: 'La ejecución no está en espera.', code: 'RUN_NOT_WAITING' },
        { status: 409 },
      )
    }

    const body = (await request.json().catch(() => null)) as Record<string, unknown> | null
    const stopAfterNodeId =
      typeof body?.stopAfterNodeId === 'string' && body.stopAfterNodeId.trim()
        ? body.stopAfterNodeId.trim()
        : null
    const stepByStep = typeof body?.stepByStep === 'boolean' ? body.stepByStep : undefined

    const result = await resumeWorkflowRun({ runId: run.id, stopAfterNodeId, stepByStep })
    if (!result.ok) {
      return NextResponse.json({ success: false, error: result.error, code: result.error }, { status: 409 })
    }

    return NextResponse.json({ success: true, data: result })
  } catch (error) {
    if (isWorkflowHandledError(error)) return workflowErrorResponse(error)
    console.error('Error reanudando ejecución:', error)
    return NextResponse.json({ error: 'Error reanudando ejecución' }, { status: 500 })
  }
}
