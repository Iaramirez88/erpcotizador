/**
 * Contexto de ejecución y variables (D3, adelanto del contrato de F2).
 *
 * - `vars` = variables internas (inmutables desde el payload externo).
 * - `steps` = salidas estructuradas por nodo.
 * - `trigger` = datos externos (body/query/headers/method).
 * - `meta` = empresa, sede, workflow y run.
 *
 * Interpolación compatible con v1: `{{campo}}` se resuelve en orden
 * `vars` → `steps` → `trigger.body` → `trigger.query` → `trigger.headers`.
 * El payload NUNCA puede escribir `vars` (solo `set_variable`/acciones internas).
 */

export type WorkflowContextTrigger = {
  kind: string
  method: string | null
  body: Record<string, unknown>
  query: Record<string, string>
  headers: Record<string, string>
}

export type WorkflowContextMeta = {
  empresaId?: string
  sedeId?: string | null
  workflowId?: string
  runId?: string
}

export type WorkflowContext = {
  trigger: WorkflowContextTrigger
  steps: Record<string, unknown>
  vars: Record<string, unknown>
  meta: WorkflowContextMeta
}

export type CreateWorkflowContextInput = {
  variables?: Record<string, unknown> | null
  triggerKind: string
  payload?: Record<string, unknown> | null
  query?: Record<string, string> | null
  headers?: Record<string, string> | null
  method?: string | null
  meta?: WorkflowContextMeta
}

const UNSAFE_PATH_SEGMENTS = new Set(['__proto__', 'constructor', 'prototype'])
const RESERVED_VARIABLE_KEYS = new Set(['meta', 'trigger', 'steps', 'vars', '__proto__', 'constructor', 'prototype'])
const VARIABLE_KEY_PATTERN = /^[a-zA-Z_][a-zA-Z0-9_.-]{0,127}$/

function isPlainRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value)
}

export function createWorkflowContext(input: CreateWorkflowContextInput): WorkflowContext {
  return {
    trigger: {
      kind: input.triggerKind,
      method: input.method ?? null,
      body: isPlainRecord(input.payload) ? { ...input.payload } : {},
      query: { ...(input.query ?? {}) },
      headers: { ...(input.headers ?? {}) },
    },
    steps: {},
    vars: { ...(input.variables ?? {}) },
    meta: { ...(input.meta ?? {}) },
  }
}

function walkPath(source: unknown, segments: string[]): unknown {
  let current: unknown = source
  for (const segment of segments) {
    if (UNSAFE_PATH_SEGMENTS.has(segment)) return undefined
    if (!isPlainRecord(current) && !Array.isArray(current)) return undefined
    if (Array.isArray(current)) {
      const index = Number(segment)
      if (!Number.isInteger(index) || index < 0 || index >= current.length) return undefined
      current = current[index]
      continue
    }
    if (!Object.prototype.hasOwnProperty.call(current, segment)) return undefined
    current = (current as Record<string, unknown>)[segment]
  }
  return current
}

function resolveWithin(source: Record<string, unknown>, path: string): unknown {
  if (Object.prototype.hasOwnProperty.call(source, path)) return source[path]
  return walkPath(source, path.split('.'))
}

/**
 * Resuelve una ruta del contexto: primero prefijos explícitos
 * (`vars.`, `steps.`, `trigger.`, `meta.`) y luego alias plano v1.
 */
export function resolveContextPath(context: WorkflowContext, path: string): unknown {
  const cleanPath = path.trim()
  if (!cleanPath) return undefined

  if (cleanPath === 'trigger') return context.trigger.kind
  if (cleanPath.startsWith('vars.')) return resolveWithin(context.vars, cleanPath.slice(5))
  if (cleanPath.startsWith('steps.')) return resolveWithin(context.steps, cleanPath.slice(6))
  if (cleanPath.startsWith('trigger.')) return walkPath(context.trigger, cleanPath.slice(8).split('.'))
  if (cleanPath.startsWith('meta.')) return walkPath(context.meta, cleanPath.slice(5).split('.'))

  const fromVars = resolveWithin(context.vars, cleanPath)
  if (fromVars !== undefined) return fromVars

  const fromSteps = resolveWithin(context.steps, cleanPath)
  if (fromSteps !== undefined) return fromSteps

  const bodyValue = walkPath(context.trigger.body, cleanPath.split('.'))
  if (bodyValue !== undefined) return bodyValue

  const queryValue = resolveWithin(context.trigger.query, cleanPath)
  if (queryValue !== undefined) return queryValue

  return resolveWithin(context.trigger.headers, cleanPath)
}

export function interpolateWorkflowVariables(template: string, context: WorkflowContext): string {
  return template.replace(/\{\{\s*([a-zA-Z0-9_.-]+)\s*\}\}/g, (_match, key: string) => {
    const value = resolveContextPath(context, key)
    if (value === undefined || value === null) return ''
    return typeof value === 'object' ? JSON.stringify(value) : String(value)
  })
}

/** Escribe una variable interna. Devuelve `false` si la clave no es segura. */
export function setContextVariable(context: WorkflowContext, key: string, value: unknown): boolean {
  const cleanKey = key.trim()
  if (!VARIABLE_KEY_PATTERN.test(cleanKey)) return false
  if (RESERVED_VARIABLE_KEYS.has(cleanKey)) return false
  const segments = cleanKey.split('.')
  if (segments.some((segment) => UNSAFE_PATH_SEGMENTS.has(segment))) return false
  context.vars[cleanKey] = value
  return true
}

/** Alias de `resolveContextPath` (nombre canónico del contrato F2/F3). */
export const resolvePath = resolveContextPath

/** Expone la salida de un nodo en `steps[nodeId]` para pasos posteriores (F3). */
export function mergeSteps(
  context: WorkflowContext,
  nodeId: string,
  output: unknown,
): WorkflowContext {
  context.steps[nodeId] = output
  return context
}

/** Entrada redactada y acotada que se guarda en `WorkflowRunStep.inputJson`. */
export function buildStepInputSnapshot(context: WorkflowContext): Record<string, unknown> {
  return {
    trigger: {
      kind: context.trigger.kind,
      method: context.trigger.method,
      body: context.trigger.body,
      query: context.trigger.query,
    },
    vars: context.vars,
    steps: context.steps,
    meta: context.meta,
  }
}
