/**
 * Módulo Workflows — fachada pública.
 *
 * Se mantiene `@/lib/workflows` como punto de importación (compatibilidad con
 * la UI y las rutas existentes) mientras la implementación vive en
 * `src/lib/workflows/*`: definición, contexto, secretos, SSRF, límites,
 * autorización, webhook y motor.
 */

export {
  WORKFLOW_EDGE_LABELS,
  WORKFLOW_NODE_KINDS,
  WORKFLOW_STATUSES,
  WORKFLOW_TRIGGER_AUTH_MODES,
  WORKFLOW_TRIGGER_KINDS,
  WORKFLOW_TRIGGER_METHODS,
  buildWorkflowWebhookUrl,
  createDefaultTriggerConfig,
  isValidWorkflowEdgeLabel,
  parseWorkflowDefinitionJson,
  parseWorkflowTriggerJson,
  type WorkflowDefinition,
  type WorkflowEdge,
  type WorkflowNode,
  type WorkflowTriggerAuth,
  type WorkflowTriggerAuthMode,
  type WorkflowTriggerCapture,
  type WorkflowTriggerConfig,
  type WorkflowTriggerResponse,
} from '@/lib/workflows/definition'

export {
  createWorkflowContext,
  interpolateWorkflowVariables,
  resolveContextPath,
  setContextVariable,
  type WorkflowContext,
} from '@/lib/workflows/context'

export {
  executeWorkflowRun,
  resumeWorkflowRun,
  type WorkflowRunActor,
  type WorkflowRunInput,
} from '@/lib/workflows/engine'

function matchCronField(field: string, value: number, min: number, max: number): boolean {
  if (field === '*') return true
  for (const part of field.split(',')) {
    const trimmed = part.trim()
    if (!trimmed) continue

    let range = trimmed
    let step = 1
    if (trimmed.includes('/')) {
      const [rangePart, stepPart] = trimmed.split('/')
      range = rangePart || '*'
      step = Number.parseInt(stepPart, 10)
      if (!Number.isFinite(step) || step <= 0) continue
    }

    let start = min
    let end = max
    if (range !== '*') {
      const [a, b] = range.split('-').map((n) => Number.parseInt(n, 10))
      start = Number.isFinite(a) ? a : min
      if (range.includes('-')) {
        end = Number.isFinite(b) ? b : max
      } else {
        end = start
      }
    }

    for (let current = start; current <= end && current <= max; current += step) {
      if (current === value) return true
    }
  }
  return false
}

export function matchesCronExpression(expression: string, date: Date): boolean {
  const parts = expression.trim().split(/\s+/)
  if (parts.length !== 5) return false
  const [minute, hour, dom, month, dow] = parts
  return matchCronField(minute, date.getMinutes(), 0, 59)
    && matchCronField(hour, date.getHours(), 0, 23)
    && matchCronField(dom, date.getDate(), 1, 31)
    && matchCronField(month, date.getMonth() + 1, 1, 12)
    && matchCronField(dow, date.getDay(), 0, 6)
}
