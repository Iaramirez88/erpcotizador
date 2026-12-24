import { prisma } from '@/lib/prisma'
import type { Prisma, WorkflowTriggerKind } from '@prisma/client'
import { isWorkflowQueueEnabled, enqueueWorkflowRun, type WorkflowRunJob } from '@/lib/workflows/queue'
import { executeWorkflowRun, type WorkflowRunInput } from '@/lib/workflows/engine'
import { redactAndTruncate } from '@/lib/workflows/secrets'
import { RUN_TRIGGER_PAYLOAD_MAX_BYTES } from '@/lib/workflows/limits'
import type { WorkflowActor, WorkflowScopeAccess } from '@/lib/workflows/authz'
import {
  applyWorkflowVersion,
  loadWorkflowVersionSnapshot,
  type WorkflowVersionSnapshot,
} from '@/lib/workflows/versioning'

/**
 * Dispatcher de Workflows (F5/F7).
 *
 * - `MANUAL` (o sin Redis) ejecuta en línea.
 * - `WEBHOOK`/`CRON`/`EVENT` con Redis encola `workflows-run` y responde
 *   `queued` (el worker procesa con el **payload completo** que viaja en el job;
 *   en BD solo queda el payload redactado).
 * - Producción ejecuta la **versión publicada** (`Workflow.publishedVersionId`);
 *   el token de pruebas y `MANUAL` usan el borrador (D5).
 */

export type DispatchInput = {
  workflow: WorkflowRunInput['workflow']
  triggerKind: WorkflowTriggerKind
  triggerPayload?: Record<string, unknown>
  triggerQuery?: Record<string, string>
  triggerHeaders?: Record<string, string>
  triggerMethod?: string | null
  actor: WorkflowActor
  access?: WorkflowScopeAccess | null
  sedeId?: string | null
  sedeSource?: WorkflowRunInput['sedeSource']
  /** Idempotencia de webhook (`Idempotency-Key`/`x-event-id`), F7. */
  idempotencyKey?: string | null
  /**
   * F7: `false` fuerza el borrador (token de pruebas). Por defecto, todo lo que
   * no sea `MANUAL` resuelve la versión publicada si existe.
   */
  usePublishedVersion?: boolean
  /** Versión ya cargada por la ruta (evita consultar dos veces). */
  resolvedVersion?: WorkflowVersionSnapshot | null
}

export type DispatchResult =
  | { kind: 'queued'; runId: string }
  | { kind: 'executed'; result: Awaited<ReturnType<typeof executeWorkflowRun>> }

export async function dispatchWorkflowRun(args: DispatchInput): Promise<DispatchResult> {
  const payload = args.triggerPayload ?? {}
  const asyncEnabled = isWorkflowQueueEnabled() && args.triggerKind !== 'MANUAL'

  let version: WorkflowVersionSnapshot | null = null
  if (args.resolvedVersion !== undefined) {
    version = args.resolvedVersion
  } else if (args.triggerKind !== 'MANUAL' && args.usePublishedVersion !== false) {
    version = await loadWorkflowVersionSnapshot({
      empresaId: args.workflow.empresaId,
      workflowId: args.workflow.id,
      versionId: args.workflow.publishedVersionId ?? null,
    })
  }
  const effectiveWorkflow = applyWorkflowVersion(args.workflow, version)
  const workflowVersionId = version?.id ?? null

  if (!asyncEnabled) {
    const result = await executeWorkflowRun({
      workflow: effectiveWorkflow,
      triggerKind: args.triggerKind,
      triggerPayload: payload,
      triggerQuery: args.triggerQuery,
      triggerHeaders: args.triggerHeaders,
      triggerMethod: args.triggerMethod,
      actor: args.actor,
      access: args.access,
      sedeId: args.sedeId,
      sedeSource: args.sedeSource,
      workflowVersionId,
    })
    return { kind: 'executed', result }
  }

  const run = await prisma.workflowRun.create({
    data: {
      empresaId: effectiveWorkflow.empresaId,
      workflowId: effectiveWorkflow.id,
      status: 'RUNNING',
      triggerKind: args.triggerKind,
      actorKind: args.actor.kind,
      actorUserId: args.actor.kind === 'USER' ? args.actor.userId : null,
      sedeId: args.sedeId ?? null,
      sedeSource: args.sedeSource ?? null,
      triggerMethod: args.triggerMethod ?? null,
      workflowVersionId,
      idempotencyKey: args.idempotencyKey ?? null,
      triggerPayloadJson: (redactAndTruncate(payload, RUN_TRIGGER_PAYLOAD_MAX_BYTES) ?? {}) as Prisma.InputJsonValue,
    },
  })

  const job: WorkflowRunJob = {
    runId: run.id,
    empresaId: effectiveWorkflow.empresaId,
    payload,
    triggerQuery: args.triggerQuery ?? {},
    triggerHeaders: args.triggerHeaders ?? {},
    triggerMethod: args.triggerMethod ?? null,
    sedeId: args.sedeId ?? null,
    sedeSource: args.sedeSource,
  }
  await enqueueWorkflowRun(job)

  return { kind: 'queued', runId: run.id }
}
