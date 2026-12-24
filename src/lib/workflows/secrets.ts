import crypto from 'node:crypto'

/**
 * Secretos del módulo Workflows (D7 / P3).
 *
 * - Cifrado AES-256-GCM con prefijo `enc:v1:` (patrón de `crm-channel-secrets.ts`).
 * - Clave: `WORKFLOW_SECRET_KEY` (actual) + `WORKFLOW_SECRET_KEY_PREVIOUS` (solo descifra).
 * - Los secretos viven cifrados dentro de `definitionJson` / `triggerJson`; nunca se
 *   devuelven en respuestas (se enmascaran con `••••••`) ni se escriben en pasos/runs.
 * - Módulo PURO (sin prisma/next) para poder probarlo con vitest.
 */

export const SECRET_PREFIX = 'enc:v1:'
export const MASKED_SECRET = '••••••'

export class WorkflowSecretKeyMissingError extends Error {
  constructor() {
    super('Falta configurar WORKFLOW_SECRET_KEY para cifrar secretos de workflows.')
    this.name = 'WorkflowSecretKeyMissingError'
  }
}

export class WorkflowSecretDecryptError extends Error {
  constructor() {
    super('No se pudo descifrar un secreto de workflow (clave incorrecta o dato corrupto).')
    this.name = 'WorkflowSecretDecryptError'
  }
}

function base64UrlEncode(value: Buffer | string) {
  return Buffer.from(value)
    .toString('base64')
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/g, '')
}

function base64UrlDecode(value: string) {
  const normalized = value.replace(/-/g, '+').replace(/_/g, '/')
  const padded = normalized + '='.repeat((4 - (normalized.length % 4 || 4)) % 4)
  return Buffer.from(padded, 'base64')
}

function deriveKey(raw: string) {
  return crypto.createHash('sha256').update(raw).digest()
}

function getCurrentKey(): Buffer {
  const raw = process.env.WORKFLOW_SECRET_KEY?.trim()
  if (!raw) throw new WorkflowSecretKeyMissingError()
  return deriveKey(raw)
}

function getPreviousKey(): Buffer | null {
  const raw = process.env.WORKFLOW_SECRET_KEY_PREVIOUS?.trim()
  if (!raw) return null
  return deriveKey(raw)
}

export function isEncryptedSecret(value: unknown): value is string {
  return typeof value === 'string' && value.startsWith(SECRET_PREFIX)
}

export function isMaskedSecret(value: unknown): boolean {
  return value === MASKED_SECRET
}

export function encryptSecret(plainText: string, options?: { force?: boolean }): string {
  if (!plainText) return ''
  if (!options?.force && isEncryptedSecret(plainText)) return plainText

  const key = getCurrentKey()
  const iv = crypto.randomBytes(12)
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv)
  const encrypted = Buffer.concat([cipher.update(plainText, 'utf8'), cipher.final()])
  const tag = cipher.getAuthTag()
  return `${SECRET_PREFIX}${base64UrlEncode(iv)}.${base64UrlEncode(tag)}.${base64UrlEncode(encrypted)}`
}

function tryDecryptWithKey(payload: string, key: Buffer): string | null {
  const body = payload.slice(SECRET_PREFIX.length)
  const [ivPart, tagPart, encryptedPart] = body.split('.')
  if (!ivPart || !tagPart || !encryptedPart) return null
  try {
    const decipher = crypto.createDecipheriv('aes-256-gcm', key, base64UrlDecode(ivPart))
    decipher.setAuthTag(base64UrlDecode(tagPart))
    const decrypted = Buffer.concat([decipher.update(base64UrlDecode(encryptedPart)), decipher.final()])
    return decrypted.toString('utf8')
  } catch {
    return null
  }
}

/** Descifra un secreto. Los valores sin prefijo (legado en claro) se devuelven tal cual. */
export function decryptSecret(value: string | null | undefined): string {
  if (!value) return ''
  if (!isEncryptedSecret(value)) return value

  const current = getCurrentKey()
  const primary = tryDecryptWithKey(value, current)
  if (primary !== null) return primary

  const previous = getPreviousKey()
  if (previous) {
    const legacy = tryDecryptWithKey(value, previous)
    if (legacy !== null) return legacy
  }
  throw new WorkflowSecretDecryptError()
}

export function tryDecryptSecret(value: string | null | undefined): string | null {
  try {
    return decryptSecret(value)
  } catch {
    return null
  }
}

export function rotateSecretValue(value: string): string {
  if (!value) return ''
  const plain = decryptSecret(value)
  return encryptSecret(plain, { force: true })
}

const SENSITIVE_KEY_FRAGMENTS = [
  'password',
  'passwd',
  'secret',
  'token',
  'authorization',
  'cookie',
  'apikey',
  'credential',
  'privatekey',
]

const BEARER_PATTERN = /^\s*(bearer|basic)\s+\S+/i

function normalizeKey(key: string) {
  return key.toLowerCase().replace(/[^a-z0-9]/g, '')
}

export function isSensitiveKey(key: string): boolean {
  const normalized = normalizeKey(key)
  if (!normalized) return false
  return SENSITIVE_KEY_FRAGMENTS.some((fragment) => normalized.includes(fragment))
}

function redactString(value: string): string {
  if (isEncryptedSecret(value)) return MASKED_SECRET
  if (BEARER_PATTERN.test(value)) return MASKED_SECRET
  return value
}

/** Redacta claves sensibles en estructuras JSON (profundidad y arreglos acotados). */
export function redactSensitive<T>(value: T, depth = 0): T {
  if (value === null || value === undefined) return value
  if (typeof value === 'string') return redactString(value) as unknown as T
  if (typeof value !== 'object') return value
  if (depth >= 8) return '[redacted:depth]' as unknown as T

  if (Array.isArray(value)) {
    const items = value.slice(0, 100).map((item) => redactSensitive(item, depth + 1))
    if (value.length > 100) items.push('[redacted:length]')
    return items as unknown as T
  }

  const output: Record<string, unknown> = {}
  for (const [key, item] of Object.entries(value as Record<string, unknown>)) {
    if (isSensitiveKey(key)) {
      output[key] = item === null || item === undefined || item === '' ? item : MASKED_SECRET
      continue
    }
    output[key] = redactSensitive(item, depth + 1)
  }
  return output as T
}

/** Trunca un valor JSON a `maxBytes`; si excede, guarda un resumen con vista previa. */
export function truncateJson<T>(value: T, maxBytes: number): unknown {
  let serialized: string
  try {
    serialized = JSON.stringify(value ?? null)
  } catch {
    return { __truncated: true, reason: 'NOT_SERIALIZABLE' }
  }
  if (serialized === undefined) serialized = 'null'
  const totalBytes = Buffer.byteLength(serialized, 'utf8')
  if (totalBytes <= maxBytes) return value

  const previewBudget = Math.max(0, maxBytes - 160)
  const preview = serialized.slice(0, previewBudget)
  return { __truncated: true, totalBytes, preview }
}

/** Redacta y trunca: lo que se persiste en pasos, runs y logs del webhook. */
export function redactAndTruncate(value: unknown, maxBytes: number): unknown {
  return truncateJson(redactSensitive(value), maxBytes)
}

type JsonRecord = Record<string, unknown>

function asRecord(value: unknown): JsonRecord | null {
  return value && typeof value === 'object' && !Array.isArray(value) ? (value as JsonRecord) : null
}

function cloneDefinition(definition: unknown): JsonRecord {
  const raw = asRecord(definition) ?? {}
  const nodes = Array.isArray(raw.nodes)
    ? raw.nodes.map((node) => {
        const item = asRecord(node) ?? {}
        const config = asRecord(item.config) ?? {}
        return { ...item, config: { ...config } }
      })
    : raw.nodes
  return { ...raw, nodes }
}

const NODE_SECRET_FIELDS = ['authToken', 'authPassword'] as const

function mapHeaderSecrets(rawHeaders: unknown, transform: (value: string) => string): unknown {
  if (typeof rawHeaders === 'string') {
    if (!rawHeaders.trim()) return rawHeaders
    try {
      const parsed = JSON.parse(rawHeaders) as unknown
      const record = asRecord(parsed)
      if (!record) return rawHeaders
      const next: JsonRecord = {}
      for (const [key, value] of Object.entries(record)) {
        next[key] = isSensitiveKey(key) ? transform(String(value ?? '')) : value
      }
      return JSON.stringify(next)
    } catch {
      return rawHeaders
    }
  }
  const record = asRecord(rawHeaders)
  if (!record) return rawHeaders
  const next: JsonRecord = {}
  for (const [key, value] of Object.entries(record)) {
    next[key] = isSensitiveKey(key) ? transform(String(value ?? '')) : value
  }
  return next
}

function mapDefinitionSecrets(
  definition: unknown,
  fieldTransform: (value: string) => string,
): JsonRecord {
  const cloned = cloneDefinition(definition)
  if (!Array.isArray(cloned.nodes)) return cloned

  for (const node of cloned.nodes as JsonRecord[]) {
    if (node.kind !== 'HTTP_REQUEST') continue
    const config = asRecord(node.config)
    if (!config) continue

    for (const field of NODE_SECRET_FIELDS) {
      const value = config[field]
      if (typeof value === 'string' && value.trim()) {
        config[field] = fieldTransform(value)
      }
    }
    if (config.headers !== undefined) {
      config.headers = mapHeaderSecrets(config.headers, (value) => fieldTransform(value))
    }
  }
  return cloned
}

/** Cifra en el lugar los secretos de la definición (idempotente: omite `enc:v1:`). */
export function encryptWorkflowDefinitionSecrets(definition: unknown): JsonRecord {
  return mapDefinitionSecrets(definition, (value) => encryptSecret(value))
}

/** Descifra los secretos de la definición para ejecutar (no los expone). */
export function decryptWorkflowDefinitionSecrets(definition: unknown): JsonRecord {
  return mapDefinitionSecrets(definition, (value) => decryptSecret(value))
}

/** Máscara para respuestas: `••••••` + `secretSet: true` en el nodo HTTP. */
export function maskWorkflowDefinitionSecrets(definition: unknown): JsonRecord {
  const cloned = cloneDefinition(definition)
  if (!Array.isArray(cloned.nodes)) return cloned

  for (const node of cloned.nodes as JsonRecord[]) {
    if (node.kind !== 'HTTP_REQUEST') continue
    const config = asRecord(node.config)
    if (!config) continue

    let hasSecret = false
    for (const field of NODE_SECRET_FIELDS) {
      const value = config[field]
      if (typeof value === 'string' && value.trim()) {
        config[field] = MASKED_SECRET
        hasSecret = true
      }
    }
    if (config.headers !== undefined) {
      config.headers = mapHeaderSecrets(config.headers, (value) => {
        if (!value.trim()) return value
        hasSecret = true
        return MASKED_SECRET
      })
    }
    if (hasSecret) config.secretSet = true
  }
  return cloned
}

/**
 * Conserva los secretos almacenados cuando el cliente reenvía la máscara
 * (`••••••`) en un PATCH. Un valor vacío borra el secreto; uno nuevo se guarda
 * (el llamador debe cifrarlo después con `encryptWorkflowDefinitionSecrets`).
 */
export function preserveMaskedDefinitionSecrets(incoming: unknown, existing: unknown): JsonRecord {
  const next = cloneDefinition(incoming)
  const previous = cloneDefinition(existing)
  const previousById = new Map<string, JsonRecord>()
  if (Array.isArray(previous.nodes)) {
    for (const node of previous.nodes as JsonRecord[]) {
      if (typeof node.id === 'string') previousById.set(node.id, node)
    }
  }

  if (!Array.isArray(next.nodes)) return next

  for (const node of next.nodes as JsonRecord[]) {
    if (node.kind !== 'HTTP_REQUEST') continue
    const config = asRecord(node.config)
    if (!config) continue
    delete config.secretSet

    const previousConfig = asRecord(previousById.get(String(node.id ?? ''))?.config) ?? {}

    for (const field of NODE_SECRET_FIELDS) {
      const value = config[field]
      if (isMaskedSecret(value)) {
        const stored = previousConfig[field]
        config[field] = typeof stored === 'string' ? stored : ''
      }
    }
    if (config.headers !== undefined) {
      let previousHeaders: JsonRecord | null = null
      try {
        const parsed = typeof previousConfig.headers === 'string'
          ? JSON.parse(previousConfig.headers)
          : previousConfig.headers
        previousHeaders = asRecord(parsed)
      } catch {
        previousHeaders = null
      }
      const restore = (value: string, key?: string) => {
        if (!isMaskedSecret(value)) return value
        const stored = key && previousHeaders ? previousHeaders[key] : undefined
        return typeof stored === 'string' ? stored : ''
      }
      if (typeof config.headers === 'string') {
        try {
          const record = asRecord(JSON.parse(config.headers))
          if (record) {
            const rebuilt: JsonRecord = {}
            for (const [key, value] of Object.entries(record)) {
              rebuilt[key] = restore(String(value ?? ''), key)
            }
            config.headers = JSON.stringify(rebuilt)
          }
        } catch {
          // JSON inválido: se conserva tal cual para que la validación lo rechace.
        }
      } else if (asRecord(config.headers)) {
        const rebuilt: JsonRecord = {}
        for (const [key, value] of Object.entries(asRecord(config.headers) ?? {})) {
          rebuilt[key] = restore(String(value ?? ''), key)
        }
        config.headers = rebuilt
      }
    }
  }
  return next
}

type TriggerLike = JsonRecord & { auth?: unknown }

function cloneTrigger(trigger: unknown): TriggerLike {
  const raw = asRecord(trigger) ?? {}
  const auth = asRecord(raw.auth) ? { ...(raw.auth as JsonRecord) } : raw.auth
  return { ...raw, auth } as TriggerLike
}

export function encryptWorkflowTriggerSecrets(trigger: unknown): JsonRecord {
  const cloned = cloneTrigger(trigger)
  const auth = asRecord(cloned.auth)
  if (auth && typeof auth.secret === 'string' && auth.secret.trim()) {
    auth.secret = encryptSecret(auth.secret)
  }
  return cloned
}

export function maskWorkflowTriggerSecrets(trigger: unknown): JsonRecord {
  const cloned = cloneTrigger(trigger)
  const auth = asRecord(cloned.auth)
  if (auth && typeof auth.secret === 'string' && auth.secret.trim()) {
    auth.secret = MASKED_SECRET
    auth.secretSet = true
  }
  return cloned
}

export function preserveMaskedTriggerSecrets(incoming: unknown, existing: unknown): JsonRecord {
  const next = cloneTrigger(incoming)
  const previous = cloneTrigger(existing)
  const auth = asRecord(next.auth)
  if (auth) {
    delete auth.secretSet
    if (isMaskedSecret(auth.secret)) {
      const stored = asRecord(previous.auth)?.secret
      auth.secret = typeof stored === 'string' ? stored : ''
    }
  }
  return next
}

/**
 * Re-cifra los secretos existentes con la clave actual (P3 `--rotate`).
 * Los valores en claro también se cifran; los cifrados se descifran con la
 * clave actual o la anterior y se vuelven a cifrar.
 */
export function rotateWorkflowDefinitionSecrets(definition: unknown): JsonRecord {
  return mapDefinitionSecrets(definition, (value) => rotateSecretValue(value))
}

export function rotateWorkflowTriggerSecrets(trigger: unknown): JsonRecord {
  const cloned = cloneTrigger(trigger)
  const auth = asRecord(cloned.auth)
  if (auth && typeof auth.secret === 'string' && auth.secret.trim()) {
    auth.secret = rotateSecretValue(auth.secret)
  }
  return cloned
}
