import { NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { requireCapabilityAccess } from '@/lib/api-rbac'
import { assertWorkflowScopeAccess, toWorkflowScopeAccess } from '@/lib/workflows/authz'
import { maskWorkflowDefinitionSecrets, maskWorkflowTriggerSecrets } from '@/lib/workflows/secrets'
import { workflowErrorResponse, isWorkflowHandledError } from '@/lib/workflows/http'

export const runtime = 'nodejs'

/**
 * Lista las versiones publicadas de un workflow (F7).
 */
export async function GET(_: Request, context: { params: Promise<{ id: string }> }) {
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

    const versions = await prisma.workflowVersion.findMany({
      where: { workflowId: id },
      orderBy: { version: 'desc' },
    })

    return NextResponse.json({
      success: true,
      data: versions.map((version) => ({
        ...version,
        triggerJson: maskWorkflowTriggerSecrets(version.triggerJson),
        definitionJson: maskWorkflowDefinitionSecrets(version.definitionJson),
      })),
    })
  } catch (error) {
    if (isWorkflowHandledError(error)) return workflowErrorResponse(error)
    console.error('Error listando versiones:', error)
    return NextResponse.json({ error: 'Error listando versiones' }, { status: 500 })
  }
}
