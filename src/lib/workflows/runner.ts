import { prisma } from '@/lib/prisma'
import { resumeWorkflowRun, executeWorkflowRun } from '@/lib/workflows/engine'
import type { WorkflowResumeJob, WorkflowRunJob } from '@/lib/workflows/queue'
import { applyWorkflowVersion, loadWorkflowVersionSnapshot } from '@/lib/workflows/versioning'

/**
 * Entrypoints del worker de Workflows (F4/F5).
 *
 * - `processWorkflowResumeJob`: reanuda un run `WAITING` vencido (F4).
 * - `processWorkflowRunJob`: procesa un run encolado con el payload completo (F5).
 */
export async function processWorkflowResumeJob(job: WorkflowResumeJob): Promise<void> {
  const result = await resumeWorkflowRun({ runId: job.runId })
  if (!result.ok) {
    if (result.error === 'RUN_NOT_RESUMABLE' || result.error === 'RUN_ALREADY_RESUMED') return
    throw new Error(result.error)
  }
}

export async function processWorkflowRunJob(job: WorkflowRunJob): Promise<void> {
  const run = await prisma.workflowRun.findUnique({
    where: { id: job.runId },
    include: { workflow: true },
  })
  if (!run) return

  // F7: el run encolado conserva la versión publicada que debe ejecutar.
  const version = await loadWorkflowVersionSnapshot({
    empresaId: run.empresaId,
    workflowId: run.workflowId,
    versionId: run.workflowVersionId,
  })
  const effectiveWorkflow = applyWorkflowVersion(run.workflow, version)

  const result = await executeWorkflowRun({
    workflow: effectiveWorkflow,
    triggerKind: run.triggerKind,
    triggerPayload: job.payload,
    triggerQuery: job.triggerQuery,
    triggerHeaders: job.triggerHeaders,
    triggerMethod: job.triggerMethod,
    actor: run.actorKind === 'USER' && run.actorUserId
      ? { kind: 'USER', userId: run.actorUserId }
      : { kind: 'SYSTEM' },
    sedeId: job.sedeId ?? run.sedeId,
    sedeSource: job.sedeSource ?? 'SYSTEM',
    workflowVersionId: version?.id ?? run.workflowVersionId,
    processRunId: run.id,
  })

  if (!result.ok) throw new Error(result.error)
}
