import { describe, it, expect, beforeEach, afterEach } from 'vitest'
import {
  MASKED_SECRET,
  SECRET_PREFIX,
  WorkflowSecretDecryptError,
  WorkflowSecretKeyMissingError,
  decryptSecret,
  decryptWorkflowDefinitionSecrets,
  encryptSecret,
  encryptWorkflowDefinitionSecrets,
  encryptWorkflowTriggerSecrets,
  isEncryptedSecret,
  maskWorkflowDefinitionSecrets,
  maskWorkflowTriggerSecrets,
  preserveMaskedDefinitionSecrets,
  preserveMaskedTriggerSecrets,
  redactAndTruncate,
  redactSensitive,
  rotateSecretValue,
  rotateWorkflowDefinitionSecrets,
  rotateWorkflowTriggerSecrets,
  truncateJson,
} from '@/lib/workflows/secrets'

const ORIGINAL_KEY = process.env.WORKFLOW_SECRET_KEY
const ORIGINAL_PREVIOUS = process.env.WORKFLOW_SECRET_KEY_PREVIOUS

type SampleDefinition = ReturnType<typeof sampleDefinition>

function sampleDefinition() {
  return {
    nodes: [
      {
        id: 'n-http',
        kind: 'HTTP_REQUEST',
        label: 'Llamar API',
        config: {
          url: 'https://api.example.com/x',
          method: 'POST',
          authType: 'bearer',
          authToken: 'super-secret-token',
          authPassword: 'p@ssw0rd',
          headers: JSON.stringify({
            'Content-Type': 'application/json',
            Authorization: 'Bearer plain-header-token',
            'X-Custom': 'visible',
          }),
        },
      },
      {
        id: 'n-lead',
        kind: 'ACTION',
        label: 'Crear lead',
        config: { action: 'create_lead', fields: { nombre: '{{nombre}}' } },
      },
    ],
    edges: [{ id: 'e1', from: 'n-http', to: 'n-lead', label: null }],
    variables: { apiUrl: 'https://api.example.com' },
  }
}

describe('secretos de workflows', () => {
  beforeEach(() => {
    process.env.WORKFLOW_SECRET_KEY = 'test-workflow-secret-key'
    delete process.env.WORKFLOW_SECRET_KEY_PREVIOUS
  })

  afterEach(() => {
    if (ORIGINAL_KEY === undefined) delete process.env.WORKFLOW_SECRET_KEY
    else process.env.WORKFLOW_SECRET_KEY = ORIGINAL_KEY
    if (ORIGINAL_PREVIOUS === undefined) delete process.env.WORKFLOW_SECRET_KEY_PREVIOUS
    else process.env.WORKFLOW_SECRET_KEY_PREVIOUS = ORIGINAL_PREVIOUS
  })

  it('cifra y descifra con prefijo enc:v1:', () => {
    const encrypted = encryptSecret('mi-secreto')
    expect(encrypted.startsWith(SECRET_PREFIX)).toBe(true)
    expect(encrypted).not.toContain('mi-secreto')
    expect(isEncryptedSecret(encrypted)).toBe(true)
    expect(decryptSecret(encrypted)).toBe('mi-secreto')
  })

  it('es idempotente al cifrar valores ya cifrados', () => {
    const encrypted = encryptSecret('mi-secreto')
    expect(encryptSecret(encrypted)).toBe(encrypted)
    expect(encryptSecret(encrypted, { force: true })).not.toBe(encrypted)
  })

  it('falla explícitamente si falta WORKFLOW_SECRET_KEY', () => {
    delete process.env.WORKFLOW_SECRET_KEY
    expect(() => encryptSecret('x')).toThrow(WorkflowSecretKeyMissingError)
  })

  it('descifra con la clave anterior durante la rotación', () => {
    const encryptedWithOld = encryptSecret('legacy-secret')
    process.env.WORKFLOW_SECRET_KEY = 'nueva-clave'
    process.env.WORKFLOW_SECRET_KEY_PREVIOUS = 'test-workflow-secret-key'
    expect(decryptSecret(encryptedWithOld)).toBe('legacy-secret')

    const rotated = rotateSecretValue(encryptedWithOld)
    expect(rotated).not.toBe(encryptedWithOld)
    expect(decryptSecret(rotated)).toBe('legacy-secret')

    delete process.env.WORKFLOW_SECRET_KEY_PREVIOUS
    expect(decryptSecret(rotated)).toBe('legacy-secret')
    expect(() => decryptSecret(encryptedWithOld)).toThrow(WorkflowSecretDecryptError)
  })

  it('cifra secretos de la definición sin tocar otros campos', () => {
    const definition = sampleDefinition()
    const encrypted = encryptWorkflowDefinitionSecrets(definition) as unknown as typeof definition
    const config = encrypted.nodes[0].config as unknown as Record<string, string>
    expect(isEncryptedSecret(config.authToken)).toBe(true)
    expect(isEncryptedSecret(config.authPassword)).toBe(true)

    const headers = JSON.parse(config.headers) as Record<string, string>
    expect(isEncryptedSecret(headers.Authorization)).toBe(true)
    expect(headers['X-Custom']).toBe('visible')
    expect(headers['Content-Type']).toBe('application/json')

    expect(encrypted.nodes[1]).toEqual(definition.nodes[1])
    expect(encrypted.variables).toEqual(definition.variables)
  })

  it('descifra la definición y conserva los valores originales', () => {
    const definition = sampleDefinition()
    const encrypted = encryptWorkflowDefinitionSecrets(definition)
    const decrypted = decryptWorkflowDefinitionSecrets(encrypted) as typeof definition
    expect(decrypted).toEqual(definition)
  })

  it('enmascara secretos para respuestas con secretSet', () => {
    const definition = sampleDefinition()
    const masked = maskWorkflowDefinitionSecrets(encryptWorkflowDefinitionSecrets(definition)) as typeof definition
    const config = masked.nodes[0].config as Record<string, unknown>
    expect(config.authToken).toBe(MASKED_SECRET)
    expect(config.authPassword).toBe(MASKED_SECRET)
    expect(config.secretSet).toBe(true)
    const headers = JSON.parse(String(config.headers)) as Record<string, string>
    expect(headers.Authorization).toBe(MASKED_SECRET)
    expect(JSON.stringify(masked)).not.toContain('super-secret-token')
  })
})

describe('preservación de máscaras y rotación', () => {
  beforeEach(() => {
    process.env.WORKFLOW_SECRET_KEY = 'test-workflow-secret-key'
    delete process.env.WORKFLOW_SECRET_KEY_PREVIOUS
  })

  afterEach(() => {
    if (ORIGINAL_KEY === undefined) delete process.env.WORKFLOW_SECRET_KEY
    else process.env.WORKFLOW_SECRET_KEY = ORIGINAL_KEY
    if (ORIGINAL_PREVIOUS === undefined) delete process.env.WORKFLOW_SECRET_KEY_PREVIOUS
    else process.env.WORKFLOW_SECRET_KEY_PREVIOUS = ORIGINAL_PREVIOUS
  })

  it('un PATCH con la máscara conserva el secreto cifrado almacenado', () => {
    const existing = encryptWorkflowDefinitionSecrets(sampleDefinition()) as unknown as SampleDefinition
    const incoming = maskWorkflowDefinitionSecrets(existing)
    const preserved = preserveMaskedDefinitionSecrets(incoming, existing) as unknown as SampleDefinition
    const preservedConfig = preserved.nodes[0].config as unknown as Record<string, unknown>
    const existingConfig = existing.nodes[0].config as unknown as Record<string, unknown>
    expect(preservedConfig.authToken).toBe(existingConfig.authToken)
    expect(isEncryptedSecret(preservedConfig.authToken)).toBe(true)
    expect(preservedConfig.secretSet).toBeUndefined()

    const preservedHeaders = JSON.parse(String(preservedConfig.headers)) as Record<string, string>
    expect(preservedHeaders.Authorization).toBe(
      (JSON.parse(String(existingConfig.headers)) as Record<string, string>).Authorization,
    )
  })

  it('un PATCH con valor nuevo reemplaza y uno vacío borra', () => {
    const existing = encryptWorkflowDefinitionSecrets(sampleDefinition())
    const incoming = {
      nodes: [
        {
          id: 'n-http',
          kind: 'HTTP_REQUEST',
          label: 'Llamar API',
          config: { authToken: 'nuevo-token', authPassword: '' },
        },
      ],
      edges: [],
      variables: {},
    }
    const preserved = preserveMaskedDefinitionSecrets(incoming, existing) as typeof incoming
    expect(preserved.nodes[0].config.authToken).toBe('nuevo-token')
    expect(preserved.nodes[0].config.authPassword).toBe('')
  })

  it('rotación de definición y trigger re-cifra con la clave actual', () => {
    const definition = sampleDefinition()
    const encrypted = encryptWorkflowDefinitionSecrets(definition) as unknown as SampleDefinition
    const trigger = { kind: 'WEBHOOK', auth: { mode: 'hmac', secret: 'hmac-secret' } }
    const encryptedTrigger = encryptWorkflowTriggerSecrets(trigger)
    expect(isEncryptedSecret((encryptedTrigger.auth as { secret: string }).secret)).toBe(true)

    process.env.WORKFLOW_SECRET_KEY = 'clave-rotada'
    process.env.WORKFLOW_SECRET_KEY_PREVIOUS = 'test-workflow-secret-key'
    const rotated = rotateWorkflowDefinitionSecrets(encrypted) as unknown as SampleDefinition
    expect((rotated.nodes[0].config as unknown as Record<string, string>).authToken).not.toBe(
      (encrypted.nodes[0].config as unknown as Record<string, string>).authToken,
    )
    const rotatedTrigger = rotateWorkflowTriggerSecrets(encryptedTrigger)
    expect((rotatedTrigger.auth as { secret: string }).secret).not.toBe(
      (encryptedTrigger.auth as { secret: string }).secret,
    )

    delete process.env.WORKFLOW_SECRET_KEY_PREVIOUS
    const decrypted = decryptWorkflowDefinitionSecrets(rotated) as typeof definition
    expect(decrypted).toEqual(definition)
    expect(decryptSecret((rotatedTrigger.auth as { secret: string }).secret)).toBe('hmac-secret')
  })

  it('enmascara y preserva el secreto del trigger', () => {
    const stored = encryptWorkflowTriggerSecrets({ kind: 'WEBHOOK', auth: { mode: 'hmac', secret: 'abc' } })
    const masked = maskWorkflowTriggerSecrets(stored)
    expect((masked.auth as Record<string, unknown>).secret).toBe(MASKED_SECRET)
    expect((masked.auth as Record<string, unknown>).secretSet).toBe(true)

    const preserved = preserveMaskedTriggerSecrets(masked, stored)
    expect((preserved.auth as Record<string, unknown>).secret).toBe((stored.auth as Record<string, unknown>).secret)
    expect((preserved.auth as Record<string, unknown>).secretSet).toBeUndefined()
  })
})

describe('redacción y truncado', () => {
  beforeEach(() => {
    process.env.WORKFLOW_SECRET_KEY = 'test-workflow-secret-key'
  })

  afterEach(() => {
    if (ORIGINAL_KEY === undefined) delete process.env.WORKFLOW_SECRET_KEY
    else process.env.WORKFLOW_SECRET_KEY = ORIGINAL_KEY
  })

  it('redacta claves sensibles y tokens en cabeceras', () => {
    const redacted = redactSensitive({
      authorization: 'Bearer abc.def',
      password: 'p',
      nested: { apiKey: 'k', ok: 'valor', cookie: 'session=1' },
      headers: 'Bearer zzz',
      list: [1, 2],
      empty: '',
    }) as Record<string, unknown>

    expect(redacted.authorization).toBe(MASKED_SECRET)
    expect(redacted.password).toBe(MASKED_SECRET)
    expect((redacted.nested as Record<string, unknown>).apiKey).toBe(MASKED_SECRET)
    expect((redacted.nested as Record<string, unknown>).cookie).toBe(MASKED_SECRET)
    expect((redacted.nested as Record<string, unknown>).ok).toBe('valor')
    expect(redacted.headers).toBe(MASKED_SECRET)
    expect(redacted.list).toEqual([1, 2])
    expect(redacted.empty).toBe('')
  })

  it('redacta valores cifrados enc:v1: para no filtrar el cifrado', () => {
    const encrypted = encryptSecret('x')
    expect(redactSensitive({ token: encrypted })).toEqual({ token: MASKED_SECRET })
  })

  it('trunca JSON grande con un resumen', () => {
    const big = { data: 'x'.repeat(2000) }
    const truncated = truncateJson(big, 500) as Record<string, unknown>
    expect(truncated.__truncated).toBe(true)
    expect(String(truncated.preview).length).toBeLessThanOrEqual(500)
    expect(truncateJson({ a: 1 }, 500)).toEqual({ a: 1 })
  })

  it('redactAndTruncate combina ambas garantías', () => {
    const result = redactAndTruncate({ password: 'abc', payload: 'y'.repeat(2000) }, 512) as Record<string, unknown>
    expect(result.__truncated).toBe(true)
    expect(String(result.preview)).toContain(MASKED_SECRET)
    expect(String(result.preview)).not.toContain('"abc"')

    const small = redactAndTruncate({ password: 'abc', ok: true }, 512) as Record<string, unknown>
    expect(small.password).toBe(MASKED_SECRET)
    expect(small.ok).toBe(true)
  })
})
