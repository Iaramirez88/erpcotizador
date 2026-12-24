import { prisma } from '@/lib/prisma'
import { normalizeString } from '@/lib/crm'
import type { Prisma, WorkflowTriggerKind } from '@prisma/client'
import {
  asRecord,
  parseWorkflowDefinitionJson,
  parseWorkflowTriggerJson,
  type WorkflowEdge,
} from '@/lib/workflows/definition'
import {
  buildStepInputSnapshot,
  createWorkflowContext,
  interpolateWorkflowVariables,
  resolveContextPath,
  setContextVariable,
  type WorkflowContext,
} from '@/lib/workflows/context'
import {
  evaluateRule,
  isConditionGroup,
  parseConditionConfig,
  type ConditionGroup,
  type ConditionRule,
} from '@/lib/workflows/conditions'
import {
  decryptSecret,
  decryptWorkflowDefinitionSecrets,
  isEncryptedSecret,
  redactAndTruncate,
  redactSensitive,
} from '@/lib/workflows/secrets'
import { assertSafeOutboundUrl, SsrfBlockedError } from '@/lib/workflows/ssrf'
import {
  resolveOperation,
  type WorkflowOperationContext,
} from '@/lib/workflows/modules'
import { computeDelay } from '@/lib/workflows/delays'
import { enqueueWorkflowResume, isWorkflowQueueEnabled } from '@/lib/workflows/queue'
import { applyWorkflowVersion, loadWorkflowVersionSnapshot } from '@/lib/workflows/versioning'
import {
  assertOperationCapabilities,
  assertUserInEmpresaSede,
  WorkflowAuthzError,
  type WorkflowActor,
  type WorkflowScopeAccess,
} from '@/lib/workflows/authz'
import {
  HTTP_MAX_CALLS_PER_RUN,
  HTTP_RESPONSE_MAX_CHARS,
  LEASE_TTL_MS,
  MAX_STEPS,
  RUN_OUTPUT_MAX_BYTES,
  RUN_REQUEST_TIMEOUT_MS,
  RUN_TRIGGER_PAYLOAD_MAX_BYTES,
  STEP_INPUT_MAX_BYTES,
  STEP_OUTPUT_MAX_BYTES,
  clampHttpTimeoutMs,
} from '@/lib/workflows/limits'

/**
 * Motor de ejecución de Workflows (F0).
 *
 * Recorre el grafo en BFS con los límites de `limits.ts`, valida el actor y las
 * capacidades de cada operación, descifra secretos solo en memoria, bloquea SSRF
 * y persiste pasos con entrada redactada/truncada (nunca el contexto completo).
 */

export type WorkflowRunActor = WorkflowActor

export type WorkflowRunInput = {
  workflow: {
    id: string
    empresaId: string
    createdById: string
    triggerJson: unknown
    definitionJson: unknown
    sedeId?: string | null
    publishedVersionId?: string | null
  }
  triggerKind: WorkflowTriggerKind
  triggerPayload?: Record<string, unknown>
  triggerQuery?: Record<string, string>
  triggerHeaders?: Record<string, string>
  triggerMethod?: string | null
  /** Actor del run (P1): USER en MANUAL, SYSTEM en WEBHOOK/CRON/EVENT. */
  actor: WorkflowRunActor
  /** Contexto RBAC del ejecutor (solo MANUAL): se usa para validar operaciones. */
  access?: WorkflowScopeAccess | null
  /** Sede efectiva del run (D1), ya resuelta por el llamador. */
  sedeId?: string | null
  sedeSource?: 'WORKFLOW' | 'USER' | 'SYSTEM' | 'NONE'
  /** F7: versión publicada que ejecuta el run (null = borrador). */
  workflowVersionId?: string | null
  /** F8: modo depuración (guarda contexto por paso, redactado). */
  debug?: boolean
  /** F8: detener la ejecución después de este nodo (deja el run `WAITING`). */
  stopAfterNodeId?: string | null
  /** F8: ejecución paso a paso (detiene tras cada nodo ejecutable). */
  stepByStep?: boolean
  /** Estado de reanudación (F4): `resumeWorkflowRun` lo inyecta. */
  resume?: {
    runId: string
    context: WorkflowContext
    queue: string[]
    visited: string[]
    processedSteps: number
    httpCalls: number
  }
  /** F5: id de un run ya creado (encolado) que el worker procesa con el payload completo. */
  processRunId?: string
}

function toInputJson(value: unknown): Prisma.InputJsonValue {
  return value as unknown as Prisma.InputJsonValue
}

function parseHeaderMap(raw: unknown): Record<string, string> {
  if (typeof raw !== 'string' || !raw.trim()) return {}
  try {
    const parsed = JSON.parse(raw)
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
      const map: Record<string, string> = {}
      for (const [key, value] of Object.entries(parsed)) {
        if (key) map[key] = String(value)
      }
      return map
    }
  } catch {
    // Se ignora JSON inválido.
  }
  return {}
}

function revealSecretTemplate(raw: unknown): string {
  const value = normalizeString(raw) ?? ''
  if (!value) return ''
  if (!isEncryptedSecret(value)) return value
  try {
    return decryptSecret(value)
  } catch {
    return ''
  }
}

/** Resuelve el valor de un campo de condición (ruta `{{x.y}}` → contexto; resto → literal/interpolado). */
function resolveConditionField(fieldTemplate: string, context: WorkflowContext): unknown {
  const trimmed = fieldTemplate.trim()
  const templateMatch = /^\{\{\s*([a-zA-Z0-9_.-]+)\s*\}\}$/.exec(trimmed)
  if (templateMatch) return resolveContextPath(context, templateMatch[1])
  if (/\{\{/.test(trimmed)) return interpolateWorkflowVariables(trimmed, context)
  return trimmed
}

/** Evalúa un nodo CONDITION (plano v1 o grupo AND/OR) contra el contexto (F4). */
function evaluateNodeCondition(config: unknown, context: WorkflowContext): boolean {
  const group = parseConditionConfig(config)
  const interpolate = (template: string) => interpolateWorkflowVariables(template, context)

  const evaluateGroup = (current: ConditionGroup): boolean => {
    if (!current.rules.length) return true
    const results = current.rules.map((rule) => {
      if (isConditionGroup(rule)) return evaluateGroup(rule)
      const prepared: ConditionRule = {
        ...rule,
        value: typeof rule.value === 'string' ? interpolate(rule.value) : rule.value,
      }
      return evaluateRule(prepared, () => resolveConditionField(rule.field, context))
    })
    return current.logic === 'OR' ? results.some(Boolean) : results.every(Boolean)
  }

  return evaluateGroup(group)
}

function normalizeEdgeBranchLabel(label: string | null): 'true' | 'false' | null {
  if (!label) return null
  const value = label.trim().toLowerCase()
  if (['true', 'verdadero', 'si', 'sí', 'yes'].includes(value)) return 'true'
  if (['false', 'falso', 'no', 'not'].includes(value)) return 'false'
  return null
}

function formatNodeError(error: unknown): string {
  if (error instanceof SsrfBlockedError) return `SSRF_BLOCKED: ${error.message}`
  if (error instanceof WorkflowAuthzError) return `${error.code}: ${error.message}`
  if (error instanceof Error) return error.message
  return 'Fallo la ejecución del nodo'
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms))
}

function parseRetryConfig(config: Record<string, unknown>): { attempts: number; backoffMs: number; maxBackoffMs: number } | null {
  const retry = asRecord(config.retry)
  if (!retry) return null
  const attempts = Number(retry.attempts ?? 0)
  if (!Number.isInteger(attempts) || attempts <= 0) return null
  const backoffMs = Number(retry.backoffMs ?? 1000)
  const maxBackoffMs = Number(retry.maxBackoffMs ?? backoffMs * 4)
  return {
    attempts,
    backoffMs: Math.max(100, Number.isFinite(backoffMs) ? backoffMs : 1000),
    maxBackoffMs: Math.max(backoffMs, Number.isFinite(maxBackoffMs) ? maxBackoffMs : backoffMs * 4),
  }
}

async function withRetry<T>(
  fn: () => Promise<T>,
  retry: { attempts: number; backoffMs: number; maxBackoffMs: number },
): Promise<T> {
  let lastError: unknown
  let backoff = retry.backoffMs
  for (let attempt = 0; attempt <= retry.attempts; attempt++) {
    try {
      return await fn()
    } catch (error) {
      lastError = error
      if (attempt < retry.attempts) {
        await sleep(backoff)
        backoff = Math.min(backoff * 2, retry.maxBackoffMs)
      }
    }
  }
  throw lastError
}

/** Ramas de error de un nodo: `config.errorNodeId` o aristas etiquetadas `error`. */
function collectErrorBranchTargets(
  node: { id: string; config: Record<string, unknown> },
  outgoing: Map<string, WorkflowEdge[]>,
  nodeById: Map<string, { id: string }>,
): string[] {
  const errorNodeId = normalizeString(node.config.errorNodeId)
  if (errorNodeId && nodeById.has(errorNodeId)) return [errorNodeId]

  const errorEdges = (outgoing.get(node.id) ?? []).filter(
    (edge) => edge.label?.trim().toLowerCase() === 'error',
  )
  return errorEdges.map((edge) => edge.to)
}

export async function executeWorkflowRun(args: WorkflowRunInput) {
  const { workflow, actor } = args
  const empresaId = workflow.empresaId
  const runSedeId = args.sedeId ?? null
  const trigger = parseWorkflowTriggerJson(workflow.triggerJson)
  const payload = args.triggerPayload ?? {}

  // P1: capacidades de las operaciones (usuario en MANUAL / lista explícita en SYSTEM).
  // En reanudación ya se validaron al crear el run; no se revalida.
  if (!args.resume) {
    await assertOperationCapabilities({ definition: workflow.definitionJson, actor, access: args.access ?? null })
  }

  const run = args.resume
    ? { id: args.resume.runId }
    : args.processRunId
      ? { id: args.processRunId }
      : await prisma.workflowRun.create({
        data: {
          empresaId,
          workflowId: workflow.id,
          status: 'RUNNING',
          triggerKind: args.triggerKind,
          actorKind: actor.kind,
          actorUserId: actor.kind === 'USER' ? actor.userId : null,
          sedeId: runSedeId,
          sedeSource: args.sedeSource ?? null,
          triggerMethod: args.triggerMethod ?? null,
          workflowVersionId: args.workflowVersionId ?? null,
          triggerPayloadJson: toInputJson(redactAndTruncate(payload, RUN_TRIGGER_PAYLOAD_MAX_BYTES) ?? {}),
        },
      })

  let definition = parseWorkflowDefinitionJson(workflow.definitionJson)
  try {
    // Descifra secretos solo en memoria (nunca se escriben en pasos ni en logs).
    definition = parseWorkflowDefinitionJson(decryptWorkflowDefinitionSecrets(workflow.definitionJson))
  } catch (error) {
    const message = formatNodeError(error)
    await prisma.workflowRun.update({
      where: { id: run.id },
      data: { status: 'FAILED', errorMessage: message, finishedAt: new Date() },
    }).catch(() => undefined)
    return { ok: false as const, runId: run.id, error: message }
  }

  const context: WorkflowContext = args.resume
    ? args.resume.context
    : createWorkflowContext({
        variables: definition.variables,
        triggerKind: trigger.kind,
        payload,
        query: args.triggerQuery ?? null,
        headers: args.triggerHeaders ?? null,
        method: args.triggerMethod ?? null,
        meta: { empresaId, sedeId: runSedeId, workflowId: workflow.id, runId: run.id },
      })

  const hasEdges = definition.edges.length > 0
  const nodeById = new Map(definition.nodes.map((node) => [node.id, node]))
  const nodeIndex = new Map(definition.nodes.map((node, index) => [node.id, index]))
  const outgoing = new Map<string, WorkflowEdge[]>()
  const incomingCount = new Map<string, number>()
  for (const edge of definition.edges) {
    const list = outgoing.get(edge.from) ?? []
    list.push(edge)
    outgoing.set(edge.from, list)
    incomingCount.set(edge.to, (incomingCount.get(edge.to) ?? 0) + 1)
  }

  const startIds = hasEdges
    ? definition.nodes.filter((node) => !(incomingCount.get(node.id) ?? 0)).map((node) => node.id)
    : definition.nodes.slice(0, 1).map((node) => node.id)
  const queue = args.resume ? [...args.resume.queue] : [...startIds]
  const visited = args.resume ? new Set(args.resume.visited) : new Set<string>()
  const deadline = Date.now() + RUN_REQUEST_TIMEOUT_MS
  let processedSteps = args.resume?.processedSteps ?? 0
  let httpCalls = args.resume?.httpCalls ?? 0
  // F8: modo depuración (contexto redactado por paso) y pausa paso a paso.
  const debugMode = Boolean(args.debug)
  const debugStopNodeId = args.stopAfterNodeId ?? null
  const debugStepByStep = args.stepByStep === true

  let dataOwnerUserId: string | null = actor.kind === 'USER' ? actor.userId : null
  const requireDataOwner = async (): Promise<string> => {
    const candidate = dataOwnerUserId ?? workflow.createdById
    await assertUserInEmpresaSede({ userId: candidate, empresaId, sedeId: runSedeId })
    dataOwnerUserId = candidate
    return candidate
  }

  const enqueueNext = (currentNodeId: string, options?: { conditionMatched: boolean | null; conditionStopped: boolean }) => {
    const nextEdges = outgoing.get(currentNodeId) ?? []
    const linearNext = definition.nodes[(nodeIndex.get(currentNodeId) ?? -1) + 1]

    if (options && options.conditionMatched !== null) {
      if (options.conditionMatched) {
        for (const edge of nextEdges) {
          if (normalizeEdgeBranchLabel(edge.label) !== 'false') queue.push(edge.to)
        }
        if (!hasEdges && linearNext) queue.push(linearNext.id)
      } else {
        const falseEdges = nextEdges.filter((edge) => normalizeEdgeBranchLabel(edge.label) === 'false')
        if (falseEdges.length) {
          for (const edge of falseEdges) queue.push(edge.to)
        } else if (!options.conditionStopped) {
          for (const edge of nextEdges) {
            if (!normalizeEdgeBranchLabel(edge.label)) queue.push(edge.to)
          }
          if (!hasEdges && linearNext) queue.push(linearNext.id)
        }
      }
      return
    }

    for (const edge of nextEdges) queue.push(edge.to)
    if (!hasEdges && linearNext) queue.push(linearNext.id)
  }

  try {
    while (queue.length) {
      const nodeId = queue.shift()!
      // P10/F2: la primera rama que llega ejecuta; las siguientes se registran SKIPPED (DUPLICATE_JOIN).
      if (visited.has(nodeId)) {
        const duplicate = nodeById.get(nodeId)
        await prisma.workflowRunStep.create({
          data: {
            empresaId,
            runId: run.id,
            nodeId,
            nodeKind: duplicate?.kind ?? 'ACTION',
            status: 'SKIPPED',
            inputJson: toInputJson({}),
            outputJson: toInputJson({ skipped: true, reason: 'DUPLICATE_JOIN' }),
            errorMessage: null,
            durationMs: 0,
            startedAt: new Date(),
            finishedAt: new Date(),
          },
        }).catch(() => undefined)
        continue
      }
      visited.add(nodeId)
      const node = nodeById.get(nodeId)
      if (!node) continue

      // NOTE/TRIGGER son decorativos (F1): no crean `WorkflowRunStep` ni consumen presupuesto.
      if (node.kind === 'NOTE' || node.kind === 'TRIGGER') {
        enqueueNext(nodeId)
        continue
      }

      if (Date.now() > deadline) {
        throw new Error('RUN_TIMEOUT: la ejecución excedió el tiempo máximo permitido')
      }
      processedSteps += 1
      if (processedSteps > MAX_STEPS) {
        throw new Error(`MAX_STEPS_EXCEEDED: la ejecución superó el máximo de ${MAX_STEPS} pasos`)
      }

      const startedAt = new Date()
      let outputJson: Record<string, unknown> = {}
      let stepError: string | null = null
      let conditionMatched: boolean | null = null
      let conditionStopped = false

      if (node.kind === 'HTTP_REQUEST') {
        const method = (normalizeString(node.config.method) || 'GET').toUpperCase()
        let url = interpolateWorkflowVariables(normalizeString(node.config.url) || '', context)
        const authType = normalizeString(node.config.authType) || 'none'
        const timeoutMs = clampHttpTimeoutMs(node.config.timeoutSeconds)

        if (!url) {
          stepError = 'Falta la URL del nodo HTTP'
        } else if (httpCalls >= HTTP_MAX_CALLS_PER_RUN) {
          stepError = `MAX_HTTP_CALLS_EXCEEDED: máximo ${HTTP_MAX_CALLS_PER_RUN} llamadas HTTP por ejecución`
        } else {
          const headers: Record<string, string> = { Accept: 'application/json' }
          for (const [key, value] of Object.entries(parseHeaderMap(node.config.headers))) {
            const headerValue = interpolateWorkflowVariables(revealSecretTemplate(value), context)
            if (key && headerValue) headers[key] = headerValue
          }
          if (authType === 'bearer') {
            const token = interpolateWorkflowVariables(revealSecretTemplate(node.config.authToken), context)
            if (token) headers.Authorization = `Bearer ${token}`
          } else if (authType === 'basic') {
            const username = interpolateWorkflowVariables(normalizeString(node.config.authUsername) || '', context)
            const password = interpolateWorkflowVariables(revealSecretTemplate(node.config.authPassword), context)
            headers.Authorization = `Basic ${Buffer.from(`${username}:${password}`).toString('base64')}`
          }

          const queryEntries = Object.entries(parseHeaderMap(node.config.query))
          if (queryEntries.length) {
            const params = new URLSearchParams()
            for (const [key, value] of queryEntries) params.append(key, interpolateWorkflowVariables(value, context))
            url = `${url}${url.includes('?') ? '&' : '?'}${params.toString()}`
          }

          const bodyText = normalizeString(node.config.body) ?? ''
          const body = ['POST', 'PUT', 'PATCH', 'DELETE'].includes(method) && bodyText.trim()
            ? interpolateWorkflowVariables(bodyText, context)
            : undefined

          try {
            const safe = await assertSafeOutboundUrl(url)
            httpCalls += 1
            const response = await fetch(safe.url.toString(), {
              method,
              signal: AbortSignal.timeout(timeoutMs),
              headers,
              body,
              redirect: 'manual',
            })
            const text = await response.text()
            if (response.status >= 300 && response.status < 400) {
              stepError = 'REDIRECT_NOT_ALLOWED: el destino respondió con una redirección'
            } else {
              outputJson = { status: response.status, ok: response.ok, body: text.slice(0, HTTP_RESPONSE_MAX_CHARS) }
              const responseVariable = normalizeString(node.config.responseVariable)
              if (responseVariable) {
                setContextVariable(context, responseVariable, text)
                setContextVariable(context, `${responseVariable}Status`, response.status)
              }
              if (!response.ok) stepError = `HTTP ${response.status}`
            }
          } catch (error) {
            stepError = formatNodeError(error)
          }
        }
      } else if (node.kind === 'CONDITION') {
        const matched = evaluateNodeCondition(node.config, context)
        conditionMatched = matched
        conditionStopped = !matched && Boolean(node.config.stopWhenFalse ?? true)
        outputJson = { matched }
      } else if (node.kind === 'DELAY') {
        const delay = computeDelay(node.config, { interpolate: (template) => interpolateWorkflowVariables(template, context) })
        if (delay) {
          // Espera persistente (F4): encola las salidas, guarda estado y deja el run WAITING.
          enqueueNext(nodeId, { conditionMatched, conditionStopped })
          const resumeStateJson = {
            queue: [...queue],
            visited: [...visited],
            processedSteps,
            httpCalls,
            debug: debugMode || undefined,
          }
          await prisma.workflowRunStep.create({
            data: {
              empresaId,
              runId: run.id,
              nodeId: node.id,
              nodeKind: node.kind,
              status: 'WAITING',
              inputJson: toInputJson(redactAndTruncate(buildStepInputSnapshot(context), STEP_INPUT_MAX_BYTES) ?? {}),
              outputJson: toInputJson({ waitedMs: delay.durationMs, resumeAt: delay.resumeAt.toISOString() }),
              errorMessage: null,
              durationMs: Date.now() - startedAt.getTime(),
              startedAt,
              finishedAt: new Date(),
            },
          })
          await prisma.workflowRun.update({
            where: { id: run.id },
            data: {
              status: 'WAITING',
              resumeAt: delay.resumeAt,
              resumeNodeId: node.id,
              resumeStateJson: toInputJson(resumeStateJson),
              contextJson: toInputJson(
                redactSensitive({ trigger: context.trigger, vars: context.vars, steps: context.steps, meta: context.meta }),
              ),
            },
          })
          if (isWorkflowQueueEnabled()) {
            await enqueueWorkflowResume({ runId: run.id, empresaId }, delay.durationMs).catch(() => undefined)
          }
          return { ok: true as const, runId: run.id, status: 'WAITING' as const, resumeAt: delay.resumeAt.toISOString() }
        }
        outputJson = { waitedMs: 0 }
      } else if (node.kind === 'ACTION') {
        const actionKey = normalizeString(node.config.action) || normalizeString(node.config.operationKey)
        const operation = actionKey ? resolveOperation(actionKey) : null
        if (!operation) {
          stepError = `UNKNOWN_OPERATION: la operación "${actionKey || ''}" no está registrada`
        } else {
          try {
            const operationContext: WorkflowOperationContext = {
              empresaId,
              sedeId: runSedeId,
              runId: run.id,
              nodeId: node.id,
              fields: asRecord(node.config.fields) ?? {},
              interpolate: (template) => interpolateWorkflowVariables(template, context),
              requireDataOwner,
              requireUserInEmpresaSede: async (userId) => {
                await assertUserInEmpresaSede({ userId, empresaId, sedeId: runSedeId })
              },
              setVariable: (key, value) => setContextVariable(context, key, value),
            }
            // F7: reintentos por nodo (config.retry) con backoff.
            const retry = parseRetryConfig(node.config)
            outputJson = retry
              ? await withRetry(() => operation.handler(operationContext), retry)
              : await operation.handler(operationContext)
          } catch (error) {
            stepError = formatNodeError(error)
          }
        }
      } else {
        outputJson = { node: node.label }
      }

      context.steps[node.id] = redactSensitive(outputJson)

      await prisma.workflowRunStep.create({
        data: {
          empresaId,
          runId: run.id,
          nodeId: node.id,
          nodeKind: node.kind,
          status: stepError ? 'FAILED' : 'SUCCEEDED',
          inputJson: toInputJson(redactAndTruncate(buildStepInputSnapshot(context), STEP_INPUT_MAX_BYTES) ?? {}),
          outputJson: toInputJson(redactAndTruncate(outputJson, STEP_OUTPUT_MAX_BYTES) ?? {}),
          errorMessage: stepError ? stepError.slice(0, 500) : null,
          durationMs: Date.now() - startedAt.getTime(),
          startedAt,
          finishedAt: new Date(),
        },
      })

      if (stepError) {
        // F7: rama de error (config.errorNodeId o aristas `error`); si no, falla el run.
        const errorTargets = collectErrorBranchTargets(node, outgoing, nodeById)
        if (errorTargets.length) {
          for (const target of errorTargets) queue.push(target)
        } else {
          throw new Error(stepError)
        }
      } else {
        // Encamina al siguiente nodo según las aristas del grafo.
        enqueueNext(nodeId, { conditionMatched, conditionStopped })
      }

      // F8: pausa de depuración (después del nodo indicado o paso a paso).
      if (debugMode) {
        const shouldPause = debugStopNodeId === node.id || debugStepByStep
        if (shouldPause) {
          const debugState = {
            queue: [...queue],
            visited: [...visited],
            processedSteps,
            httpCalls,
            debug: true,
          }
          let persisted = false
          try {
            await prisma.workflowRun.update({
              where: { id: run.id },
              data: {
                status: 'WAITING',
                resumeAt: null,
                resumeNodeId: node.id,
                resumeStateJson: toInputJson(debugState),
                contextJson: toInputJson(
                  redactSensitive({ trigger: context.trigger, vars: context.vars, steps: context.steps, meta: context.meta }),
                ),
              },
            })
            persisted = true
          } catch (error) {
            throw new Error(`DEBUG_PAUSE_FAILED: ${formatNodeError(error)}`)
          }
          if (persisted) {
            return { ok: true as const, runId: run.id, status: 'WAITING' as const, debugPausedAtNodeId: node.id }
          }
        }
        // Sin pausa: el contexto redactado se refresca tras cada paso (solo en debug).
        await prisma.workflowRun.update({
          where: { id: run.id },
          data: {
            contextJson: toInputJson(
              redactSensitive({ trigger: context.trigger, vars: context.vars, steps: context.steps, meta: context.meta }),
            ),
          },
        }).catch(() => undefined)
      }
    }

    await prisma.workflowRun.update({
      where: { id: run.id },
      data: {
        status: 'SUCCEEDED',
        outputJson: toInputJson(redactAndTruncate(context, RUN_OUTPUT_MAX_BYTES) ?? {}),
        finishedAt: new Date(),
      },
    })

    return { ok: true as const, runId: run.id, output: redactSensitive(context) }
  } catch (error) {
    const message = formatNodeError(error)
    await prisma.workflowRun.update({
      where: { id: run.id },
      data: { status: 'FAILED', errorMessage: message.slice(0, 500), finishedAt: new Date() },
    }).catch(() => undefined)
    return { ok: false as const, runId: run.id, error: message }
  }
}

function asStringRecord(value: unknown): Record<string, string> {
  const record = asRecord(value) ?? {}
  const output: Record<string, string> = {}
  for (const [key, item] of Object.entries(record)) output[key] = String(item ?? '')
  return output
}

/** Reconstruye el contexto de ejecución desde `contextJson` (redactado). */
function restoreContext(raw: unknown): WorkflowContext {
  const record = asRecord(raw) ?? {}
  const trigger = asRecord(record.trigger) ?? {}
  return {
    trigger: {
      kind: String(trigger.kind ?? 'WEBHOOK'),
      method: typeof trigger.method === 'string' ? trigger.method : null,
      body: asRecord(trigger.body) ?? {},
      query: asStringRecord(trigger.query),
      headers: asStringRecord(trigger.headers),
    },
    steps: asRecord(record.steps) ?? {},
    vars: asRecord(record.vars) ?? {},
    meta: asRecord(record.meta) ?? {},
  }
}

/**
 * Reanuda un run `WAITING` cuyo `resumeAt` venció (F4).
 *
 * Adquiere el lease de forma condicional (`updateMany` sobre `WAITING`) para
 * evitar que dos workers reanuden el mismo run, reconstruye el contexto y
 * continúa el grafo desde el estado guardado.
 */
export async function resumeWorkflowRun(args: { runId: string; stopAfterNodeId?: string | null; stepByStep?: boolean }) {
  const run = await prisma.workflowRun.findUnique({
    where: { id: args.runId },
    include: { workflow: true },
  })
  if (!run || run.status !== 'WAITING') {
    return { ok: false as const, runId: args.runId, error: 'RUN_NOT_RESUMABLE' }
  }
  if (run.resumeAt && run.resumeAt.getTime() > Date.now()) {
    return { ok: false as const, runId: args.runId, error: 'RESUME_NOT_DUE' }
  }

  const claimed = await prisma.workflowRun.updateMany({
    where: { id: run.id, status: 'WAITING' },
    data: {
      status: 'RUNNING',
      attempt: { increment: 1 },
      leaseOwner: `resume:${args.runId}`,
      leaseExpiresAt: new Date(Date.now() + LEASE_TTL_MS),
      heartbeatAt: new Date(),
    },
  })
  if (!claimed.count) {
    return { ok: false as const, runId: args.runId, error: 'RUN_ALREADY_RESUMED' }
  }

  const state = asRecord(run.resumeStateJson) ?? {}
  const queue = Array.isArray(state.queue) ? state.queue.map(String) : []
  const visited = Array.isArray(state.visited) ? state.visited.map(String) : []
  const processedSteps = Number.isFinite(Number(state.processedSteps)) ? Number(state.processedSteps) : 0
  const httpCalls = Number.isFinite(Number(state.httpCalls)) ? Number(state.httpCalls) : 0
  const debugMode = state.debug === true

  // F7: la reanudación mantiene la versión publicada del run (si la tiene).
  const version = await loadWorkflowVersionSnapshot({
    empresaId: run.empresaId,
    workflowId: run.workflowId,
    versionId: run.workflowVersionId,
  })
  const effectiveWorkflow = applyWorkflowVersion(run.workflow, version)

  const actor: WorkflowActor =
    run.actorKind === 'USER' && run.actorUserId
      ? { kind: 'USER', userId: run.actorUserId }
      : { kind: 'SYSTEM' }

  return executeWorkflowRun({
    workflow: effectiveWorkflow,
    triggerKind: run.triggerKind,
    triggerPayload: {},
    actor,
    sedeId: run.sedeId,
    sedeSource: (run.sedeSource as WorkflowRunInput['sedeSource']) ?? 'SYSTEM',
    triggerMethod: run.triggerMethod,
    workflowVersionId: run.workflowVersionId,
    debug: debugMode || args.stepByStep === true || Boolean(args.stopAfterNodeId),
    stopAfterNodeId: args.stopAfterNodeId ?? null,
    // En debug, continuar sin nodo destino = avanzar un solo paso.
    stepByStep: args.stepByStep ?? (debugMode && !args.stopAfterNodeId ? true : false),
    resume: {
      runId: run.id,
      context: restoreContext(run.contextJson),
      queue,
      visited,
      processedSteps,
      httpCalls,
    },
  })
}



