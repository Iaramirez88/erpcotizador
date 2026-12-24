import crypto from 'node:crypto'
import { prisma } from '@/lib/prisma'
import { enforcePublicActionRateLimit } from '@/lib/public-form-security'
import {
  WEBHOOK_LOG_BODY_MAX_BYTES,
  WEBHOOK_LOG_HEADER_MAX_LENGTH,
  WEBHOOK_LOG_MAX_HEADERS,
  WEBHOOK_MAX_BODY_BYTES,
  WEBHOOK_RATE_LIMIT_EMPRESA_PER_HOUR,
  WEBHOOK_RATE_LIMIT_PER_MINUTE,
  positiveEnvInt,
} from '@/lib/workflows/limits'
import { redactAndTruncate, redactSensitive } from '@/lib/workflows/secrets'

/**
 * Utilidades del webhook público de workflows (F0).
 *
 * - Lectura del cuerpo con límite de tamaño y JSON estricto.
 * - Hash del token (nunca se guarda el token en claro en el log).
 * - Registro en `WorkflowWebhookRequest` antes de ejecutar (incluye rechazos).
 * - Rate limit reutilizando `enforcePublicActionRateLimit` (Redis + memoria).
 */

export type WebhookBodyResult =
  | { ok: true; body: Record<string, unknown> | null; rawBytes: number; raw: string }
  | { ok: false; status: number; code: string; error: string }

export function parseWebhookJsonObject(raw: string): WebhookBodyResult {
  const trimmed = raw.trim()
  if (!trimmed) return { ok: true, body: null, rawBytes: 0, raw: '' }
  let parsed: unknown
  try {
    parsed = JSON.parse(trimmed)
  } catch {
    return { ok: false, status: 400, code: 'INVALID_JSON', error: 'El cuerpo no es JSON válido' }
  }
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    return { ok: false, status: 400, code: 'INVALID_JSON', error: 'El cuerpo debe ser un objeto JSON' }
  }
  return { ok: true, body: parsed as Record<string, unknown>, rawBytes: Buffer.byteLength(trimmed, 'utf8'), raw: trimmed }
}

export async function readWorkflowWebhookBody(request: Request): Promise<WebhookBodyResult> {
  const contentLength = Number(request.headers.get('content-length') || 0)
  if (Number.isFinite(contentLength) && contentLength > WEBHOOK_MAX_BODY_BYTES) {
    return {
      ok: false,
      status: 413,
      code: 'PAYLOAD_TOO_LARGE',
      error: `El cuerpo excede el máximo permitido (${WEBHOOK_MAX_BODY_BYTES} bytes)`,
    }
  }
  if (!request.body) return { ok: true, body: null, rawBytes: 0, raw: '' }

  const reader = request.body.getReader()
  const decoder = new TextDecoder()
  let totalBytes = 0
  let raw = ''

  while (true) {
    const { done, value } = await reader.read()
    if (done) break
    totalBytes += value.byteLength
    if (totalBytes > WEBHOOK_MAX_BODY_BYTES) {
      await reader.cancel().catch(() => undefined)
      return {
        ok: false,
        status: 413,
        code: 'PAYLOAD_TOO_LARGE',
        error: `El cuerpo excede el máximo permitido (${WEBHOOK_MAX_BODY_BYTES} bytes)`,
      }
    }
    raw += decoder.decode(value, { stream: true })
  }
  raw += decoder.decode()
  return parseWebhookJsonObject(raw)
}

export function hashWebhookToken(token: string): string {
  return crypto.createHash('sha256').update(token).digest('hex')
}

export function sanitizeWebhookHeaders(headers: Headers): Record<string, string> {
  const output: Record<string, string> = {}
  let count = 0
  for (const [key, value] of headers.entries()) {
    if (count >= WEBHOOK_LOG_MAX_HEADERS) break
    const redacted = redactSensitive({ [key]: value })
    output[key] = String(redacted[key] ?? '').slice(0, WEBHOOK_LOG_HEADER_MAX_LENGTH)
    count += 1
  }
  return output
}

export function sanitizeWebhookQuery(url: URL): Record<string, string> {
  const output: Record<string, string> = {}
  let count = 0
  for (const [key, value] of url.searchParams.entries()) {
    if (count >= 100) break
    const redacted = redactSensitive({ [key]: value })
    output[key] = String(redacted[key] ?? '').slice(0, WEBHOOK_LOG_HEADER_MAX_LENGTH)
    count += 1
  }
  return output
}

export async function recordWorkflowWebhookRequest(args: {
  empresaId: string
  workflowId: string | null
  tokenHash: string
  method: string
  headers: Record<string, string>
  query: Record<string, string>
  body: Record<string, unknown> | null
  bodySize: number
  ip: string | null
  userAgent: string | null
  authMode: string
  authOk: boolean
  httpStatus: number
  runId?: string | null
  errorMessage?: string | null
  receivedAt: Date
  durationMs: number
}): Promise<void> {
  try {
    await prisma.workflowWebhookRequest.create({
      data: {
        empresaId: args.empresaId,
        workflowId: args.workflowId,
        tokenHash: args.tokenHash,
        method: args.method,
        headersRedactedJson: args.headers,
        queryJson: args.query,
        bodyJson: args.body
          ? (redactAndTruncate(args.body, WEBHOOK_LOG_BODY_MAX_BYTES) as object)
          : undefined,
        bodySize: args.bodySize,
        ip: args.ip ? args.ip.slice(0, 128) : null,
        userAgent: args.userAgent ? args.userAgent.slice(0, 512) : null,
        authMode: args.authMode,
        authOk: args.authOk,
        httpStatus: args.httpStatus,
        runId: args.runId ?? null,
        errorMessage: args.errorMessage ? args.errorMessage.slice(0, 512) : null,
        receivedAt: args.receivedAt,
        durationMs: Math.max(0, Math.round(args.durationMs)),
      },
    })
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Error inesperado'
    console.warn('[workflows] No se pudo registrar la solicitud de webhook.', { error: message })
  }
}

export function enforceWebhookTokenRateLimit(request: Request, tokenHash: string) {
  return enforcePublicActionRateLimit({
    request,
    scope: 'workflow-webhook-token',
    identifier: tokenHash,
    limit: positiveEnvInt(process.env.WORKFLOW_WEBHOOK_RATE_LIMIT_PER_MINUTE, WEBHOOK_RATE_LIMIT_PER_MINUTE),
    windowSeconds: 60,
  })
}

export function enforceWebhookEmpresaRateLimit(request: Request, empresaId: string) {
  return enforcePublicActionRateLimit({
    request,
    scope: 'workflow-webhook-empresa',
    identifier: empresaId,
    limit: positiveEnvInt(
      process.env.WORKFLOW_WEBHOOK_RATE_LIMIT_EMPRESA_PER_HOUR,
      WEBHOOK_RATE_LIMIT_EMPRESA_PER_HOUR,
    ),
    windowSeconds: 3600,
  })
}