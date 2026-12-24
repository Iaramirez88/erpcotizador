import { NextResponse } from 'next/server'
import type { Prisma, WorkflowRunStatus } from '@prisma/client'
import { prisma } from '@/lib/prisma'
import { requireCapabilityAccess } from '@/lib/api-rbac'
import { assertWorkflowScopeAccess, toWorkflowScopeAccess } from '@/lib/workflows/authz'
import { workflowErrorResponse, isWorkflowHandledError } from '@/lib/workflows/http'

export const runtime = 'nodejs'

const RUN_STATUSES: WorkflowRunStatus[] = ['RUNNING', 'WAITING', 'SUCCEEDED', 'FAILED', 'CANCELED']

function parseDate(value: string | null): Date | null {
  if (!value) return null
  const parsed = new Date(value)
  return Number.isNaN(parsed.getTime()) ? null : parsed
}

export async function GET(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const access = await requireCapabilityAccess({
      domain: 'CAPTACION',
      subdomain: 'WORKFLOWS',
      action: 'READ',
      scope: 'SEDE',
    })
    if (!access.ok) return access.response

    const { id } = await context.params
    const workflow = await prisma.workflow.findFirst({ where: { id, empresaId: access.empresaId } })
    if (!workflow) return NextResponse.json({ error: 'Workflow no encontrado' }, { status: 404 })

    await assertWorkflowScopeAccess({ workflow, access: toWorkflowScopeAccess(access), action: 'READ' })

    // F8: historial con filtros (estado/fecha) y paginación.
    const { searchParams } = new URL(request.url)
    const statusParam = (searchParams.get('status') ?? '').toUpperCase() as WorkflowRunStatus
    const status = RUN_STATUSES.includes(statusParam) ? statusParam : null
    const from = parseDate(searchParams.get('from'))
    const to = parseDate(searchParams.get('to'))
    const pageRaw = Number.parseInt(searchParams.get('page') ?? '', 10)
    const page = Number.isFinite(pageRaw) && pageRaw > 0 ? pageRaw : 1
    const limitRaw = Number.parseInt(searchParams.get('limit') ?? '', 10)
    const limit = Number.isFinite(limitRaw) ? Math.min(Math.max(limitRaw, 1), 100) : 20

    const where: Prisma.WorkflowRunWhereInput = { workflowId: id, empresaId: access.empresaId }
    if (status) where.status = status
    if (from || to) {
      where.startedAt = {
        ...(from ? { gte: from } : {}),
        ...(to ? { lte: to } : {}),
      }
    }

    const [total, runs, latestRun] = await Promise.all([
      prisma.workflowRun.count({ where }),
      prisma.workflowRun.findMany({
        where,
        orderBy: { startedAt: 'desc' },
        skip: (page - 1) * limit,
        take: limit,
        include: { _count: { select: { steps: true } } },
      }),
      // Último run (sin filtros) con el estado por nodo para los badges del lienzo.
      prisma.workflowRun.findFirst({
        where: { workflowId: id, empresaId: access.empresaId },
        orderBy: { startedAt: 'desc' },
        select: {
          id: true,
          status: true,
          startedAt: true,
          finishedAt: true,
          errorMessage: true,
          steps: {
            orderBy: { startedAt: 'asc' },
            select: { nodeId: true, nodeKind: true, status: true, errorMessage: true },
          },
        },
      }),
    ])

    return NextResponse.json({
      success: true,
      data: runs,
      pagination: { page, limit, total, totalPages: Math.max(1, Math.ceil(total / limit)) },
      latestRun,
    })
  } catch (error) {
    if (isWorkflowHandledError(error)) return workflowErrorResponse(error)
    console.error('Error listando ejecuciones:', error)
    return NextResponse.json({ error: 'Error listando ejecuciones' }, { status: 500 })
  }
}
