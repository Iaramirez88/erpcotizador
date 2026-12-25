import crypto from 'node:crypto'

// ============================================================================
// Cifrado de credenciales DIAN (AES-256-GCM), separado por empresa.
// Mismo patrón que `crm-channel-secrets.ts`: IV + auth tag + ciphertext.
// ============================================================================

function base64UrlEncode(value: Buffer | string): string {
  return Buffer.from(value)
    .toString('base64')
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/g, '')
}

function base64UrlDecode(value: string): Buffer {
  const normalized = value.replace(/-/g, '+').replace(/_/g, '/')
  const padded = normalized + '='.repeat((4 - (normalized.length % 4 || 4)) % 4)
  return Buffer.from(padded, 'base64')
}

function getSecretMaterial(): Buffer {
  const secret = process.env.DIAN_SECRET || process.env.NEXTAUTH_SECRET || ''
  if (!secret) {
    throw new Error('Falta configurar DIAN_SECRET o NEXTAUTH_SECRET para cifrar credenciales DIAN.')
  }
  return crypto.createHash('sha256').update(secret).digest()
}

export function encryptDianSecret(plainText: string): string {
  if (!plainText) return ''

  const key = getSecretMaterial()
  const iv = crypto.randomBytes(12)
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv)
  const encrypted = Buffer.concat([cipher.update(plainText, 'utf8'), cipher.final()])
  const tag = cipher.getAuthTag()

  return [base64UrlEncode(iv), base64UrlEncode(tag), base64UrlEncode(encrypted)].join('.')
}

export function decryptDianSecret(payload: string | null | undefined): string {
  if (!payload) return ''

  const [ivPart, tagPart, encryptedPart] = payload.split('.')
  if (!ivPart || !tagPart || !encryptedPart) return ''

  try {
    const key = getSecretMaterial()
    const decipher = crypto.createDecipheriv('aes-256-gcm', key, base64UrlDecode(ivPart))
    decipher.setAuthTag(base64UrlDecode(tagPart))
    return Buffer.concat([decipher.update(base64UrlDecode(encryptedPart)), decipher.final()]).toString('utf8')
  } catch {
    return ''
  }
}

/** Cifra un objeto de credenciales completo como JSON. */
export function encryptDianCredentials(credentials: Record<string, unknown>): string {
  return encryptDianSecret(JSON.stringify(credentials))
}

/** Descifra un blob de credenciales y devuelve el objeto plano (o `{}`). */
export function decryptDianCredentials(payload: string | null | undefined): Record<string, unknown> {
  const text = decryptDianSecret(payload)
  if (!text) return {}
  try {
    const parsed: unknown = JSON.parse(text)
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? (parsed as Record<string, unknown>) : {}
  } catch {
    return {}
  }
}
