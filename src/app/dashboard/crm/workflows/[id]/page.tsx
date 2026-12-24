import { redirect } from 'next/navigation'
import { notFound } from 'next/navigation'
import { WorkflowEditorClient } from '@/components/workflows/workflow-editor-client'
import { WorkflowRunsClient } from '@/components/workflows/workflow-runs-client'
import { auth } from '@/lib/auth'
import { canAccessCapability } from '@/lib/api-rbac'
import { prisma } from '@/lib/prisma'
import { resolveUserIdFromSession } from '@/lib/session-user'
import {
  parseWorkflowDefinitionJson,
  parseWorkflowTriggerJson,
  type WorkflowDefinition,
  type WorkflowTriggerConfig,
} from '@/lib/workflows'
import { assertWorkflowScopeAccess, toWorkflowScopeAccess } from '@/lib/workflows/authz'
import {
  maskWorkflowDefinitionSecrets,
  maskWorkflowTriggerSecrets,
} from '@/lib/workflows/secrets'

export default async function WorkflowEditorPage({ params }: { params: Promise<{ id: string }> }) {
  const session = await auth()
  if (!session?.user) redirect('/auth/login')

  const userId = await resolveUserIdFromSession(session)
  if (!userId) redirect('/auth/login')

  const access = await canAccessCapability({
    domain: 'CAPTACION',
    subdomain: 'WORKFLOWS',
    action: 'READ',
    scope: 'SEDE',
  })
  if (!access.ok) redirect('/dashboard/crm/workflows')

  const { id } = await params
  const workflow = await prisma.workflow.findFirst({ where: { id, empresaId: access.empresaId } })
  if (!workflow) notFound()

  // D1: el editor solo se abre si el usuario tiene alcance sobre la sede del workflow.
  try {
    await assertWorkflowScopeAccess({ workflow, access: toWorkflowScopeAccess(access), action: 'READ' })
  } catch {
    redirect('/dashboard/crm/workflows')
  }

  // F0: los secretos se enmascaran antes de llegar al cliente.
  const maskedTrigger = maskWorkflowTriggerSecrets(
    parseWorkflowTriggerJson(workflow.triggerJson),
  ) as unknown as WorkflowTriggerConfig
  const maskedDefinition = maskWorkflowDefinitionSecrets(
    parseWorkflowDefinitionJson(workflow.definitionJson),
  ) as unknown as WorkflowDefinition

  return (
    <div className="space-y-5">
      <WorkflowEditorClient
        initialWorkflow={{
          id: workflow.id,
          name: workflow.name,
          description: workflow.description,
          status: workflow.status,
          webhookToken: workflow.webhookToken,
          trigger: maskedTrigger,
          definition: maskedDefinition,
        }}
      />
      <WorkflowRunsClient workflowId={workflow.id} />
    </div>
  )
}

