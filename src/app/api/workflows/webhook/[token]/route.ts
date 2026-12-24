import { NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { dispatchWorkflowRun } from '@/lib/workflows/dispatcher'
import { getPublicRequestIp } from '@/lib/public-form-security'
import {
  assertEmpresaPuedeEjecutar,
  resolveRunSede,
  WorkflowAuthzError,
  type WorkflowActor,
} from '@/lib/workflows/authz'
import { isWorkflowHandledError, workflowErrorResponse } from '@/lib/workflows/http'
import { decryptSecret } from '@/lib/workflows/secrets'
import { buildWorkflowWebhookResponse, verifyWorkflowHeaderSecret, verifyWorkflowHmac } from '@/lib/workflows/webhook-auth'
import { applyWorkflowVersion, loadWorkflowVersionSnapshot } from '@/lib/workflows/versioning'
import {
  enforceWebhookEmpresaRateLimit,
  enforceWebhookTokenRateLimit,
  hashWebhookToken,
  readWorkflowWebhookBody,
  recordWorkflowWebhookRequest,
  sanitizeWebhookHeaders,
  sanitizeWebhookQuery,
} from '@/lib/workflows/webhook'

export const runtime = 'nodejs'

const ALLOWED_METHODS = new Set(['GET', 'POST', 'PUT'])

/**
 * Trigger público de workflows por webhook (F0).
 *
 * Protecciones: token en la ruta (autenticación), rate limit por token y por
 * empresa, límite de tamaño (256 KB), JSON estricto, registro en
 * `WorkflowWebhookRequest` (antes de ejecutar, incluidos rechazos), gating de
 * módulo/plan y ejecución con actor `SYSTEM`. El payload nunca fija la sede.
 */
export async function GET(request: Request, context: { params: Promise<{ token: string }> }) {
  return handleWebhook(request, context)
}

export async function POST(request: Request, context: { params: Promise<{ token: string }> }) {
  return handleWebhook(request, context)
}

export async function PUT(request: Request, context: { params: Promise<{ token: string }> }) {
  return handleWebhook(request, context)
}

async function handleWebhook(request: Request, context: { params: Promise<{ token: string }> }) {
  const receivedAt = new Date()
  const startedAt = Date.now()
  const method = request.method.toUpperCase()
  const url = new URL(request.url)
  const { token } = await context.params
  const tokenHash = hashWebhookToken(token)
  const ip = getPublicRequestIp(request)
  const userAgent = request.headers.get('user-agent')
  const headers = sanitizeWebhookHeaders(request.headers)
  const query = sanitizeWebhookQuery(url)

  let logEmpresaId: string | null = null
  let logWorkflowId: string | null = null
  let logAuthOk = false
  let logAuthMode = 'token'
  let logBody: Record<string, unknown> | null = null
  let logBodySize = 0

  const respond = async (status: number, body: Record<string, unknown>, args?: { runId?: string; errorMessage?: string }) => {
    if (logEmpresaId) {
      await recordWorkflowWebhookRequest({
        empresaId: logEmpresaId,
        workflowId: logWorkflowId,
        tokenHash,
        method,
        headers,
        query,
        body: logBody,
        bodySize: logBodySize,
        ip,
        userAgent,
        authMode: logAuthMode,
        authOk: logAuthOk,
        httpStatus: status,
        runId: args?.runId ?? null,
        errorMessage: args?.errorMessage ?? null,
        receivedAt,
        durationMs: Date.now() - startedAt,
      })
    }
    return NextResponse.json(body, { status })
  }

  try {
    if (!ALLOWED_METHODS.has(method)) {
      return await respond(405, { error: 'Método no permitido', code: 'METHOD_NOT_ALLOWED' }, { errorMessage: 'METHOD_NOT_ALLOWED' })
    }

    // Rate limit por token (también para tokens inválidos: evita enumeración).
    const tokenLimit = await enforceWebhookTokenRateLimit(request, tokenHash)
    if (!tokenLimit.allowed) {
      return await respond(
        429,
        { error: 'Demasiadas solicitudes', code: 'RATE_LIMITED', retryAfterSeconds: tokenLimit.retryAfterSeconds },
        { errorMessage: 'RATE_LIMITED' },
      )
    }

    // F7: token de producción (ACTIVE) o token de pruebas (TESTING, ejecuta el borrador).
    let workflow = await prisma.workflow.findUnique({ where: { webhookToken: token } })
    let isTestToken = false
    if (!workflow) {
      workflow = await prisma.workflow.findUnique({ where: { webhookTestToken: token } })
      isTestToken = Boolean(workflow)
    }
    if (!workflow || (isTestToken ? workflow.status !== 'TESTING' : workflow.status !== 'ACTIVE')) {
      return await respond(404, { error: 'Workflow no disponible', code: 'WORKFLOW_NOT_AVAILABLE' }, { errorMessage: 'WORKFLOW_NOT_AVAILABLE' })
    }
    logEmpresaId = workflow.empresaId
    logWorkflowId = workflow.id
    logAuthOk = true

    // F7 (D5): producción ejecuta la versión publicada; el token de pruebas usa el borrador.
    const resolvedVersion = isTestToken
      ? null
      : await loadWorkflowVersionSnapshot({
          empresaId: workflow.empresaId,
          workflowId: workflow.id,
          versionId: workflow.publishedVersionId,
        })
    const effectiveWorkflow = applyWorkflowVersion(workflow, resolvedVersion)

    // F7: idempotencia por Idempotency-Key / x-event-id.
    const idempotencyKey = request.headers.get('idempotency-key') ?? request.headers.get('x-event-id') ?? null
    if (idempotencyKey) {
      const existing = await prisma.workflowRun.findFirst({
        where: { empresaId: workflow.empresaId, idempotencyKey },
        select: { id: true },
      })
      if (existing) {
        return await respond(200, { success: true, runId: existing.id, duplicated: true }, { runId: existing.id })
      }
    }

    const empresaLimit = await enforceWebhookEmpresaRateLimit(request, workflow.empresaId)
    if (!empresaLimit.allowed) {
      return await respond(
        429,
        { error: 'Demasiadas solicitudes', code: 'RATE_LIMITED', retryAfterSeconds: empresaLimit.retryAfterSeconds },
        { errorMessage: 'RATE_LIMITED' },
      )
    }

    const parsedBody = await readWorkflowWebhookBody(request)
    if (!parsedBody.ok) {
      return await respond(parsedBody.status, { error: parsedBody.error, code: parsedBody.code }, { errorMessage: parsedBody.code })
    }
    logBody = parsedBody.body
    logBodySize = parsedBody.rawBytes

    const payload: Record<string, unknown> = parsedBody.body ? { ...parsedBody.body } : {}
    // D1: el payload externo nunca fija ni sobrescribe la sede del run.
    delete payload.sedeId

    await assertEmpresaPuedeEjecutar({ empresaId: workflow.empresaId })

    // F5: autenticación opcional (triggerJson.auth.mode = 'hmac' | 'header').
    const triggerRaw = effectiveWorkflow.triggerJson && typeof effectiveWorkflow.triggerJson === 'object'
      ? effectiveWorkflow.triggerJson as Record<string, unknown>
      : {}
    const auth = triggerRaw.auth && typeof triggerRaw.auth === 'object'
      ? triggerRaw.auth as Record<string, unknown>
      : {}
    const authModeRaw = String(auth.mode ?? '').toLowerCase()
    logAuthMode = authModeRaw === 'hmac' ? 'hmac' : authModeRaw === 'header' ? 'header' : 'token'
    if (authModeRaw === 'hmac') {
      const secretEncrypted = typeof auth.secret === 'string' ? auth.secret : ''
      const secret = secretEncrypted ? decryptSecret(secretEncrypted) : ''
      const headerName = String(auth.headerName ?? 'x-signature')
      const signature = request.headers.get(headerName) ?? ''
      const valid = verifyWorkflowHmac({
        secret,
        rawBody: parsedBody.raw,
        signature,
        algorithm: String(auth.algorithm ?? 'sha256'),
      })
      if (!valid) {
        logAuthOk = false
        return await respond(401, { error: 'Firma inválida', code: 'INVALID_SIGNATURE' }, { errorMessage: 'INVALID_SIGNATURE' })
      }
    } else if (authModeRaw === 'header') {
      const secretEncrypted = typeof auth.secret === 'string' ? auth.secret : ''
      const secret = secretEncrypted ? decryptSecret(secretEncrypted) : ''
      const headerName = String(auth.headerName ?? 'x-api-key')
      const headerValue = request.headers.get(headerName) ?? ''
      const valid = verifyWorkflowHeaderSecret({ secret, headerValue })
      if (!valid) {
        logAuthOk = false
        return await respond(401, { error: 'Autenticación inválida', code: 'INVALID_AUTH' }, { errorMessage: 'INVALID_AUTH' })
      }
    }

    // F5: `capture` decide qué datos externos entran al contexto de ejecución.
    // El log de solicitudes siempre registra headers/query redactados (F0).
    const captureRaw = triggerRaw.capture && typeof triggerRaw.capture === 'object'
      ? triggerRaw.capture as Record<string, unknown>
      : {}
    const captureHeaders = captureRaw.headers !== false
    const captureQuery = captureRaw.query !== false

    const actor: WorkflowActor = { kind: 'SYSTEM' }
    const sede = resolveRunSede({ workflowSedeId: workflow.sedeId, actor })
    const dispatched = await dispatchWorkflowRun({
      workflow: effectiveWorkflow,
      triggerKind: 'WEBHOOK',
      triggerPayload: payload,
      triggerQuery: captureQuery ? query : {},
      triggerHeaders: captureHeaders ? headers : {},
      triggerMethod: method,
      actor,
      sedeId: sede.sedeId,
      sedeSource: sede.source,
      idempotencyKey,
      resolvedVersion,
      usePublishedVersion: !isTestToken,
    })

    if (dispatched.kind === 'queued') {
      const spec = buildWorkflowWebhookResponse({
        config: effectiveWorkflow.triggerJson,
        runId: dispatched.runId,
        interpolate: (template) => template.replace(
          /\{\{\s*([a-zA-Z0-9_.-]+)\s*\}\}/g,
          (_match, key: string) => String((payload as Record<string, unknown>)[key] ?? ''),
        ),
      })
      let bodyJson: Record<string, unknown>
      try {
        const parsed = JSON.parse(spec.body)
        bodyJson = parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : { body: spec.body }
      } catch {
        bodyJson = { body: spec.body }
      }
      bodyJson.runId = bodyJson.runId ?? dispatched.runId
      return await respond(spec.status, bodyJson, { runId: dispatched.runId })
    }

    const result = dispatched.result
    return await respond(
      result.ok ? 200 : 422,
      { success: result.ok, runId: result.runId, error: result.ok ? undefined : result.error },
      { runId: result.runId, errorMessage: result.ok ? undefined : result.error },
    )
  } catch (error) {
    if (error instanceof WorkflowAuthzError) {
      return await respond(error.status, { error: error.message, code: error.code }, { errorMessage: error.code })
    }
    if (isWorkflowHandledError(error)) return workflowErrorResponse(error)
    console.error('Error en webhook de workflow:', error)
    return await respond(500, { error: 'Error en webhook de workflow', code: 'INTERNAL_ERROR' }, { errorMessage: 'INTERNAL_ERROR' })
  }
}
