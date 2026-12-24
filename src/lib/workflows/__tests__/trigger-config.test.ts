import { describe, it, expect, vi } from 'vitest'

vi.mock('@/lib/crm', () => ({
  normalizeString: (value: unknown) => (typeof value === 'string' ? value.trim() : ''),
  parseOpportunityStage: (value: unknown) => (typeof value === 'string' && value.trim() ? value.trim() : null),
}))
vi.mock('@/lib/prisma', () => ({ prisma: {} }))

import { createDefaultTriggerConfig, parseWorkflowTriggerJson } from '@/lib/workflows/definition'
import { validateWorkflowTrigger } from '@/lib/workflows/validation'

describe('trigger extendido (F5)', () => {
  it('parsea y preserva método, timezone, auth y response', () => {
    const parsed = parseWorkflowTriggerJson({
      kind: 'WEBHOOK',
      method: 'put',
      timezone: 'America/Bogota',
      auth: { mode: 'hmac', headerName: 'x-signature', secret: 'enc:v1:abc', algorithm: 'sha256' },
      response: { status: 201, headers: { 'X-Ok': '1' }, bodyTemplate: '{"runId":"{{runId}}"}' },
    })

    expect(parsed.kind).toBe('WEBHOOK')
    expect(parsed.method).toBe('PUT')
    expect(parsed.timezone).toBe('America/Bogota')
    expect(parsed.auth).toMatchObject({
      mode: 'hmac',
      headerName: 'x-signature',
      secret: 'enc:v1:abc',
      algorithm: 'sha256',
    })
    expect(parsed.response).toMatchObject({ status: 201, headers: { 'X-Ok': '1' } })
  })

  it('normaliza métodos inválidos y auth desconocida', () => {
    const parsed = parseWorkflowTriggerJson({ kind: 'WEBHOOK', method: 'DELETE', auth: { mode: 'magic' } })
    expect(parsed.method).toBeNull()
    expect(parsed.auth?.mode).toBe('token')
  })

  it('parsea auth por cabecera y captura de headers/query', () => {
    const parsed = parseWorkflowTriggerJson({
      kind: 'WEBHOOK',
      auth: { mode: 'header', headerName: 'x-api-key', secret: 'enc:v1:abc' },
      capture: { headers: false },
    })
    expect(parsed.auth).toMatchObject({ mode: 'header', headerName: 'x-api-key' })
    expect(parsed.capture).toEqual({ headers: false, query: true })
    expect(parseWorkflowTriggerJson({ kind: 'WEBHOOK' }).capture).toBeNull()
  })

  it('valida auth por cabecera y capture', () => {
    expect(() => validateWorkflowTrigger({ kind: 'WEBHOOK', auth: { mode: 'header' } })).toThrowError(
      expect.objectContaining({ code: 'MISSING_TRIGGER_SECRET' }),
    )
    expect(() =>
      validateWorkflowTrigger({ kind: 'WEBHOOK', auth: { mode: 'header', headerName: 'x-api-key', secret: 's3cr3t' } }),
    ).not.toThrow()
    expect(() => validateWorkflowTrigger({ kind: 'WEBHOOK', capture: { headers: 'no' } })).toThrowError(
      expect.objectContaining({ code: 'INVALID_TRIGGER_CAPTURE', path: 'trigger.capture.headers' }),
    )
    expect(validateWorkflowTrigger({ kind: 'WEBHOOK', capture: { headers: false, query: true } }).capture).toEqual({
      headers: false,
      query: true,
    })
  })

  it('valida método, autenticación y estado de respuesta', () => {
    expect(() => validateWorkflowTrigger({ kind: 'WEBHOOK', method: 'DELETE' })).toThrowError(
      expect.objectContaining({ code: 'INVALID_TRIGGER_METHOD' }),
    )
    expect(() => validateWorkflowTrigger({ kind: 'WEBHOOK', auth: { mode: 'magic' } })).toThrowError(
      expect.objectContaining({ code: 'INVALID_TRIGGER_AUTH_MODE' }),
    )
    expect(() => validateWorkflowTrigger({ kind: 'WEBHOOK', auth: { mode: 'hmac' } })).toThrowError(
      expect.objectContaining({ code: 'MISSING_TRIGGER_SECRET' }),
    )
    expect(() => validateWorkflowTrigger({ kind: 'WEBHOOK', response: { status: 99 } })).toThrowError(
      expect.objectContaining({ code: 'INVALID_TRIGGER_RESPONSE_STATUS' }),
    )

    const ok = validateWorkflowTrigger({
      kind: 'WEBHOOK',
      method: 'POST',
      auth: { mode: 'hmac', secret: 'secreto-compartido', headerName: 'x-signature' },
      response: { status: 202 },
    })
    expect(ok.auth?.mode).toBe('hmac')
    expect(ok.response?.status).toBe(202)
  })

  it('createDefaultTriggerConfig devuelve la forma base compatible con v1', () => {
    const cron = createDefaultTriggerConfig('CRON')
    expect(cron.kind).toBe('CRON')
    expect(cron.method).toBeNull()
    expect(createDefaultTriggerConfig().method).toBe('POST')
    expect(createDefaultTriggerConfig().auth).toBeNull()
    expect(createDefaultTriggerConfig().response).toBeNull()
    expect(createDefaultTriggerConfig().capture).toBeNull()
  })
})
