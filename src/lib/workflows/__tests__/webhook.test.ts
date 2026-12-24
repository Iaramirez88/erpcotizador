import { describe, it, expect, vi, beforeEach } from 'vitest'

const webhookRequestCreate = vi.fn()

vi.mock('@/lib/prisma', () => ({
  prisma: {
    workflowWebhookRequest: {
      create: (...args: unknown[]) => webhookRequestCreate(...args),
    },
  },
}))

vi.mock('@/lib/public-form-security', () => ({
  getPublicRequestIp: () => '203.0.113.10',
  enforcePublicActionRateLimit: vi.fn(async () => ({ allowed: true, retryAfterSeconds: 0 })),
}))

import {
  hashWebhookToken,
  parseWebhookJsonObject,
  readWorkflowWebhookBody,
  recordWorkflowWebhookRequest,
  sanitizeWebhookHeaders,
  sanitizeWebhookQuery,
} from '@/lib/workflows/webhook'
import { MASKED_SECRET } from '@/lib/workflows/secrets'

describe('webhook — validación de cuerpo', () => {
  it('acepta un objeto JSON', () => {
    const result = parseWebhookJsonObject('{"nombre":"Ana"}')
    expect(result).toMatchObject({ ok: true, body: { nombre: 'Ana' } })
  })

  it('acepta cuerpo vacío como null', () => {
    expect(parseWebhookJsonObject('   ')).toMatchObject({ ok: true, body: null })
  })

  it('rechaza JSON inválido', () => {
    const result = parseWebhookJsonObject('{nombre:')
    expect(result).toMatchObject({ ok: false, status: 400, code: 'INVALID_JSON' })
  })

  it('rechaza arreglos y primitivos', () => {
    expect(parseWebhookJsonObject('[1,2]')).toMatchObject({ ok: false, code: 'INVALID_JSON' })
    expect(parseWebhookJsonObject('"texto"')).toMatchObject({ ok: false, code: 'INVALID_JSON' })
    expect(parseWebhookJsonObject('42')).toMatchObject({ ok: false, code: 'INVALID_JSON' })
  })

  it('readWorkflowWebhookBody rechaza cuerpos mayores al límite por content-length', async () => {
    const request = new Request('https://app.example.com/api/workflows/webhook/tok', {
      method: 'POST',
      headers: { 'content-length': String(300 * 1024), 'content-type': 'application/json' },
      body: '{}',
    })
    const result = await readWorkflowWebhookBody(request)
    expect(result).toMatchObject({ ok: false, status: 413, code: 'PAYLOAD_TOO_LARGE' })
  })

  it('readWorkflowWebhookBody valida el JSON del stream', async () => {
    const request = new Request('https://app.example.com/api/workflows/webhook/tok', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: '{"ok":true}',
    })
    await expect(readWorkflowWebhookBody(request)).resolves.toMatchObject({ ok: true, body: { ok: true } })
  })
})

describe('webhook — token, cabeceras y log', () => {
  beforeEach(() => {
    webhookRequestCreate.mockReset()
    webhookRequestCreate.mockResolvedValue({})
  })

  it('hashea el token y nunca lo guarda en claro', () => {
    const hash = hashWebhookToken('token-secreto')
    expect(hash).toHaveLength(64)
    expect(hash).not.toContain('token-secreto')
    expect(hashWebhookToken('token-secreto')).toBe(hash)
    expect(hashWebhookToken('otro')).not.toBe(hash)
  })

  it('redacta cabeceras sensibles', () => {
    const headers = sanitizeWebhookHeaders(new Headers({
      authorization: 'Bearer abc123',
      cookie: 'session=xyz',
      'content-type': 'application/json',
      'x-api-key': 'k-123',
    }))
    expect(headers.authorization).toBe(MASKED_SECRET)
    expect(headers.cookie).toBe(MASKED_SECRET)
    expect(headers['x-api-key']).toBe(MASKED_SECRET)
    expect(headers['content-type']).toBe('application/json')
  })

  it('redacta query params sensibles', () => {
    const url = new URL('https://app.example.com/hook?token=abc&origen=form')
    const query = sanitizeWebhookQuery(url)
    expect(query.token).toBe(MASKED_SECRET)
    expect(query.origen).toBe('form')
  })

  it('registra la solicitud con el cuerpo redactado', async () => {
    await recordWorkflowWebhookRequest({
      empresaId: 'emp-1',
      workflowId: 'wf-1',
      tokenHash: 'hash',
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      query: {},
      body: { nombre: 'Ana', password: 'secreto', nested: { authorization: 'Bearer x' } },
      bodySize: 120,
      ip: '203.0.113.10',
      userAgent: 'test-agent',
      authMode: 'token',
      authOk: true,
      httpStatus: 200,
      runId: 'run-1',
      errorMessage: null,
      receivedAt: new Date('2026-12-24T12:00:00Z'),
      durationMs: 42,
    })

    expect(webhookRequestCreate).toHaveBeenCalledTimes(1)
    const payload = webhookRequestCreate.mock.calls[0]?.[0] as { data: Record<string, unknown> }
    const bodyJson = payload.data.bodyJson as Record<string, unknown>
    expect(bodyJson.nombre).toBe('Ana')
    expect(bodyJson.password).toBe(MASKED_SECRET)
    expect((bodyJson.nested as Record<string, unknown>).authorization).toBe(MASKED_SECRET)
    expect(JSON.stringify(payload.data)).not.toContain('secreto')
    expect(payload.data.authMode).toBe('token')
    expect(payload.data.httpStatus).toBe(200)
  })

  it('un fallo al registrar no rompe la ejecución', async () => {
    webhookRequestCreate.mockRejectedValueOnce(new Error('db down'))
    await expect(
      recordWorkflowWebhookRequest({
        empresaId: 'emp-1',
        workflowId: null,
        tokenHash: 'hash',
        method: 'POST',
        headers: {},
        query: {},
        body: null,
        bodySize: 0,
        ip: null,
        userAgent: null,
        authMode: 'token',
        authOk: false,
        httpStatus: 404,
        receivedAt: new Date(),
        durationMs: 1,
      }),
    ).resolves.toBeUndefined()
  })
})
