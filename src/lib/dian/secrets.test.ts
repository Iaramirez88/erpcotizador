import { describe, it, expect, beforeEach, afterEach } from 'vitest'
import { encryptDianCredentials, decryptDianCredentials, encryptDianSecret, decryptDianSecret } from '@/lib/dian/secrets'

describe('dian secrets (AES-256-GCM)', () => {
  beforeEach(() => {
    process.env.DIAN_SECRET = 'test-dian-secret'
  })

  afterEach(() => {
    delete process.env.DIAN_SECRET
  })

  it('hace roundtrip de credenciales sin exponer el texto plano', () => {
    const enc = encryptDianCredentials({ password: 'p4ss', token: 'tok3n' })
    expect(enc).toBeTruthy()
    expect(enc).not.toContain('p4ss')
    expect(enc).not.toContain('tok3n')
    expect(decryptDianCredentials(enc)).toEqual({ password: 'p4ss', token: 'tok3n' })
  })

  it('maneja entradas vacías o inválidas de forma segura', () => {
    expect(encryptDianSecret('')).toBe('')
    expect(decryptDianSecret('')).toBe('')
    expect(decryptDianSecret(null)).toBe('')
    expect(decryptDianCredentials('')).toEqual({})
    expect(decryptDianCredentials('no.es.un.payload.valido')).toEqual({})
  })

  it('dos cifrados del mismo texto producen distintos ciphertext (IV aleatorio)', () => {
    const a = encryptDianSecret('mismo-texto')
    const b = encryptDianSecret('mismo-texto')
    expect(a).not.toBe(b)
    expect(decryptDianSecret(a)).toBe('mismo-texto')
    expect(decryptDianSecret(b)).toBe('mismo-texto')
  })
})
