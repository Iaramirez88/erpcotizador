import crypto from 'node:crypto'

/**
 * Autenticación y respuesta del webhook de Workflows (F5).
 *
 * - Firma HMAC opcional (`triggerJson.auth.mode = 'hmac'`) con comparación en
 *   tiempo constante (`timingSafeEqual`).
 * - Respuesta configurable (`triggerJson.response`): status, headers y
 *   `bodyTemplate` interpolado.
 */

export function verifyWorkflowHmac(args: {
  secret: string
  rawBody: string
  signature: string
  algorithm?: string
}): boolean {
  if (!args.secret || !args.signature) return false
  const algorithm = (args.algorithm || 'sha256').toLowerCase()
  try {
    const expected = crypto.createHmac(algorithm, args.secret).update(args.rawBody, 'utf8').digest()
    const received = Buffer.from(args.signature, 'hex')
    if (received.length !== expected.length) return false
    return crypto.timingSafeEqual(received, expected)
  } catch {
    return false
  }
}

/**
 * F5: autenticación por cabecera con secreto compartido (p. ej. `x-api-key`).
 * Compara en tiempo constante hasheando ambos valores (no filtra la longitud).
 */
export function verifyWorkflowHeaderSecret(args: { secret: string; headerValue: string }): boolean {
  if (!args.secret || !args.headerValue) return false
  const expected = crypto.createHash('sha256').update(args.secret, 'utf8').digest()
  const received = crypto.createHash('sha256').update(args.headerValue, 'utf8').digest()
  return crypto.timingSafeEqual(expected, received)
}

export type WebhookResponseConfig = {
  status?: number
  headers?: Record<string, string>
  bodyTemplate?: string
}

export type WebhookResponseSpec = {
  status: number
  headers: Record<string, string>
  body: string
}

/**
 * Construye la respuesta del webhook según `triggerJson.response`.
 * Por defecto: `202 { success: true, runId }`.
 */
export function buildWorkflowWebhookResponse(args: {
  config: unknown
  runId: string
  interpolate: (template: string) => string
}): WebhookResponseSpec {
  const record = (args.config && typeof args.config === 'object' && !Array.isArray(args.config)
    ? args.config as Record<string, unknown>
    : {})
  const response = (record.response && typeof record.response === 'object' && !Array.isArray(record.response)
    ? record.response as Record<string, unknown>
    : {})

  const rawStatus = Number(response.status)
  const status = Number.isInteger(rawStatus) && rawStatus >= 200 && rawStatus < 600 ? rawStatus : 202

  const headers: Record<string, string> = { 'Content-Type': 'application/json' }
  if (response.headers && typeof response.headers === 'object' && !Array.isArray(response.headers)) {
    for (const [key, value] of Object.entries(response.headers as Record<string, unknown>)) {
      if (key) headers[key] = String(value ?? '')
    }
  }

  const template = typeof response.bodyTemplate === 'string' && response.bodyTemplate.trim()
    ? response.bodyTemplate.trim()
    : '{"success":true,"runId":"{{runId}}"}'
  const body = args.interpolate(template.replace(/\{\{\s*runId\s*\}\}/g, args.runId))

  return { status, headers, body }
}
