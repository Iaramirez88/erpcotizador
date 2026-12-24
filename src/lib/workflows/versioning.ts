import { prisma } from '@/lib/prisma'

/**
 * Resolución de versiones publicadas (F7 / D5).
 *
 * - Producción (webhook de producción, cron, evento) ejecuta la versión
 *   publicada (`Workflow.publishedVersionId`) congelada en `WorkflowVersion`.
 * - El token de pruebas y la ejecución manual usan el borrador.
 * - Workflows `ACTIVE` anteriores a F7 sin versión publicada siguen ejecutando
 *   su borrador (compatibilidad).
 */

export type WorkflowVersionSnapshot = {
  id: string
  version: number
  definitionJson: unknown
  triggerJson: unknown
}

export async function loadWorkflowVersionSnapshot(args: {
  empresaId: string
  workflowId: string
  versionId: string | null | undefined
}): Promise<WorkflowVersionSnapshot | null> {
  if (!args.versionId) return null
  const version = await prisma.workflowVersion.findFirst({
    where: { id: args.versionId, empresaId: args.empresaId, workflowId: args.workflowId },
    select: { id: true, version: true, definitionJson: true, triggerJson: true },
  })
  if (!version) return null
  return {
    id: version.id,
    version: version.version,
    definitionJson: version.definitionJson,
    triggerJson: version.triggerJson,
  }
}

/** Sustituye definición/disparador del workflow por los de la versión congelada. */
export function applyWorkflowVersion<T extends { definitionJson: unknown; triggerJson: unknown }>(
  workflow: T,
  version: WorkflowVersionSnapshot | null,
): T {
  if (!version) return workflow
  return {
    ...workflow,
    definitionJson: version.definitionJson,
    triggerJson: version.triggerJson,
  }
}
