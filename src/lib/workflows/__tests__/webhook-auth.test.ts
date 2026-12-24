import { describe, it, expect } from 'vitest'
import crypto from 'node:crypto'
import { verifyWorkflowHmac, verifyWorkflowHeaderSecret, buildWorkflowWebhookResponse } from '@/lib/workflows/webhook-auth'

function sign(rawBody: string, secret: string, algorithm = 'sha256'): string {
  return crypto.createHmac(algorithm, secret).update(rawBody, 'utf8').digest('hex')
}

describe('verifyWorkflowHmac (F5)', () => {
  it('acepta una firma válida y rechaza una inválida', () => {
    const secret = 'secreto-hmac'
    const body = '{"nombre":"Ana"}'
    const valid = sign(body, secret)

    expect(verifyWorkflowHmac({ secret, rawBody: body, signature: valid })).toBe(true)
    expect(verifyWorkflowHmac({ secret, rawBody: body, signature: '0'.repeat(64) })).toBe(false)
    expect(verifyWorkflowHmac({ secret, rawBody: body + 'x', signature: valid })).toBe(false)
  })

  it('rechaza si falta secret o signature', () => {
    expect(verifyWorkflowHmac({ secret: '', rawBody: 'x', signature: 'a'.repeat(64) })).toBe(false)
    expect(verifyWorkflowHmac({ secret: 's', rawBody: 'x', signature: '' })).toBe(false)
  })

  it('soporta algoritmo configurable', () => {
    const body = 'payload'
    const signature = sign(body, 's', 'sha512')
    expect(verifyWorkflowHmac({ secret: 's', rawBody: body, signature, algorithm: 'sha512' })).toBe(true)
    expect(verifyWorkflowHmac({ secret: 's', rawBody: body, signature, algorithm: 'sha256' })).toBe(false)
  })
})

describe('verifyWorkflowHeaderSecret (F5)', () => {
  it('acepta el secreto exacto y rechaza cualquier otro', () => {
    expect(verifyWorkflowHeaderSecret({ secret: 's3cr3t', headerValue: 's3cr3t' })).toBe(true)
    expect(verifyWorkflowHeaderSecret({ secret: 's3cr3t', headerValue: 's3cr3t2' })).toBe(false)
    expect(verifyWorkflowHeaderSecret({ secret: 's3cr3t', headerValue: '' })).toBe(false)
    expect(verifyWorkflowHeaderSecret({ secret: '', headerValue: 's3cr3t' })).toBe(false)
  })
})

describe('buildWorkflowWebhookResponse (F5)', () => {
  it('por defecto devuelve 202 con JSON success+runId', () => {
    const spec = buildWorkflowWebhookResponse({ config: {}, runId: 'run-1', interpolate: (t) => t })
    expect(spec.status).toBe(202)
    expect(JSON.parse(spec.body)).toMatchObject({ success: true, runId: 'run-1' })
  })

  it('respeta status, headers y bodyTemplate', () => {
    const spec = buildWorkflowWebhookResponse({
      config: {
        response: {
          status: 200,
          headers: { 'X-Custom': 'hola' },
          bodyTemplate: '{"ok":true,"id":"{{runId}}"}',
        },
      },
      runId: 'run-9',
      interpolate: (t) => t,
    })
    expect(spec.status).toBe(200)
    expect(spec.headers['X-Custom']).toBe('hola')
    expect(spec.body).toBe('{"ok":true,"id":"run-9"}')
  })

  it('interpola variables del payload en bodyTemplate', () => {
    const spec = buildWorkflowWebhookResponse({
      config: { response: { bodyTemplate: '{"id":"{{runId}}","x":"{{extra}}"}' } },
      runId: 'run-1',
      interpolate: (t) => t.replace('{{extra}}', '42'),
    })
    expect(spec.body).toBe('{"id":"run-1","x":"42"}')
  })

  it('ignora status inválido (fuera de 200-599)', () => {
    expect(buildWorkflowWebhookResponse({ config: { response: { status: 99 } }, runId: 'r', interpolate: (t) => t }).status).toBe(202)
  })
})
