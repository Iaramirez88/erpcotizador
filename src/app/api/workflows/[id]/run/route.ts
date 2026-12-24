import { NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { requireCapabilityAccess } from '@/lib/api-rbac'
import { executeWorkflowRun } from '@/lib/workflows'
import {
  assertEmpresaPuedeEjecutar,
  assertWorkflowScopeAccess,
  resolveRunSede,
  toWorkflowScopeAccess,
} from '@/lib/workflows/authz'
import { workflowErrorResponse, isWorkflowHandledError } from '@/lib/workflows/http'

export const runtime = 'nodejs'

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const access = await requireCapabilityAccess({
      domain: 'CAPTACION',
      subdomain: 'WORKFLOWS',
      action: 'EXECUTE',
      scope: 'SEDE',
    })
    if (!access.ok) return access.response

    const { id } = await context.params
    const workflow = await prisma.workflow.findFirst({ where: { id, empresaId: access.empresaId } })
    if (!workflow) return NextResponse.json({ error: 'Workflow no encontrado' }, { status: 404 })

    const scopeAccess = toWorkflowScopeAccess(access)
    // D1: alcance de la sede del workflow / de empresa.
    await assertWorkflowScopeAccess({ workflow, access: scopeAccess, action: 'EXECUTE' })
    // Gating de módulo y vigencia del plan.
    await assertEmpresaPuedeEjecutar({ empresaId: access.empresaId })

    const body = (await request.json().catch(() => null)) as Record<string, unknown> | null
    const payload: Record<string, unknown> = body && typeof body === 'object' && !Array.isArray(body) ? { ...body } : {}
    // D1: el payload externo nunca fija ni sobrescribe la sede del run.
    delete payload.sedeId

    // F8: ejecución en modo depuración (paso a paso o deteniéndose tras un nodo).
    const debugMode = typeof body?.mode === 'string' && body.mode.toLowerCase() === 'debug'
    const stopAfterNodeId =
      typeof body?.stopAfterNodeId === 'string' && body.stopAfterNodeId.trim()
        ? body.stopAfterNodeId.trim()
        : null
    const stepByStep = body?.stepByStep === true
    const inputOverride =
      body?.inputOverride && typeof body.inputOverride === 'object' && !Array.isArray(body.inputOverride)
        ? (body.inputOverride as Record<string, unknown>)
        : null
    // Las claves de control no forman parte del payload del disparador.
    delete payload.mode
    delete payload.stopAfterNodeId
    delete payload.stepByStep
    delete payload.inputOverride
    const triggerPayload = inputOverride ? { ...payload, ...inputOverride } : payload
    delete triggerPayload.sedeId

    const actor = { kind: 'USER' as const, userId: access.userId }
    const sede = resolveRunSede({
      workflowSedeId: workflow.sedeId,
      actor,
      userSedeId: access.sedeId,
    })

    const result = await executeWorkflowRun({
      workflow,
      triggerKind: 'MANUAL',
      triggerPayload,
      actor,
      access: scopeAccess,
      sedeId: sede.sedeId,
      sedeSource: sede.source,
      triggerMethod: 'MANUAL',
      // La ejecución manual siempre usa el borrador (D5).
      workflowVersionId: null,
      debug: debugMode,
      stopAfterNodeId: debugMode ? stopAfterNodeId : null,
      stepByStep: debugMode && stepByStep,
    })

    return NextResponse.json({ success: result.ok, data: result }, { status: result.ok ? 200 : 422 })
  } catch (error) {
    if (isWorkflowHandledError(error)) return workflowErrorResponse(error)
    console.error('Error ejecutando workflow:', error)
    return NextResponse.json({ error: 'Error ejecutando workflow' }, { status: 500 })
  }
}
