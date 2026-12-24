import { NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { requireCapabilityAccess } from '@/lib/api-rbac'
import { assertWorkflowScopeAccess, toWorkflowScopeAccess } from '@/lib/workflows/authz'
import { workflowErrorResponse, isWorkflowHandledError } from '@/lib/workflows/http'

export const runtime = 'nodejs'

export async function GET(_: Request, context: { params: Promise<{ runId: string }> }) {
  try {
    const access = await requireCapabilityAccess({
      domain: 'CAPTACION',
      subdomain: 'WORKFLOWS',
      action: 'READ',
      scope: 'SEDE',
    })
    if (!access.ok) return access.response

    const { runId } = await context.params
    const run = await prisma.workflowRun.findFirst({
      where: { id: runId, empresaId: access.empresaId },
      include: {
        workflow: { select: { name: true, sedeId: true } },
        steps: { orderBy: { startedAt: 'asc' } },
      },
    })
    if (!run) return NextResponse.json({ error: 'Ejecución no encontrada' }, { status: 404 })

    await assertWorkflowScopeAccess({
      workflow: run.workflow,
      access: toWorkflowScopeAccess(access),
      action: 'READ',
    })

    return NextResponse.json({
      success: true,
      data: { ...run, workflow: { name: run.workflow.name } },
    })
  } catch (error) {
    if (isWorkflowHandledError(error)) return workflowErrorResponse(error)
    console.error('Error obteniendo ejecución:', error)
    return NextResponse.json({ error: 'Error obteniendo ejecución' }, { status: 500 })
  }
}

