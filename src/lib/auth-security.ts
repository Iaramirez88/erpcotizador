/**
 * Seguridad de autenticación: errores tipados para login y rate limiting.
 *
 * - Errores que heredan de `CredentialsSignin` para exponer un `code`
 *   estable al cliente (la página de login lee `result.code`).
 * - Rate limiting por IP con Redis y fallback a memoria (mismo patrón que
 *   `public-form-security.ts`, pero con prefijo propio para el flujo de auth).
 */

import { createHash } from 'crypto'
import { CredentialsSignin } from 'next-auth'
import Redis from 'ioredis'

/* -------------------------------------------------------------------------- */
/* Errores de login (código estable en la URL `?error=CredentialsSignin&code=`) */
/* -------------------------------------------------------------------------- */

export class EmailNotVerifiedError extends CredentialsSignin {
  code = 'EMAIL_NOT_VERIFIED'
}

export class AccountSuspendedError extends CredentialsSignin {
  code = 'ACCOUNT_SUSPENDED'
}

export class AccountLockedError extends CredentialsSignin {
  code = 'ACCOUNT_LOCKED'
}

export class TooManyAttemptsError extends CredentialsSignin {
  code = 'TOO_MANY_ATTEMPTS'
}

/* -------------------------------------------------------------------------- */
/* Configuración (env con valores por defecto)                                 */
/* -------------------------------------------------------------------------- */

function positiveInteger(value: string | undefined, fallback: number) {
  const parsed = Number(value)
  return Number.isInteger(parsed) && parsed > 0 ? parsed : fallback
}

export const LOGIN_RATE_LIMIT_PER_MINUTE = positiveInteger(
  process.env.LOGIN_RATE_LIMIT_PER_MINUTE,
  10
)
export const LOGIN_MAX_FAILED_ATTEMPTS = positiveInteger(
  process.env.LOGIN_MAX_FAILED_ATTEMPTS,
  5
)
export const LOGIN_LOCKOUT_SECONDS = positiveInteger(
  process.env.LOGIN_LOCKOUT_SECONDS,
  60 * 60 // 1 hora
)

export const VERIFY_RATE_LIMIT_PER_MINUTE = positiveInteger(
  process.env.VERIFY_RATE_LIMIT_PER_MINUTE,
  10
)
export const VERIFICATION_MAX_ATTEMPTS = positiveInteger(
  process.env.VERIFICATION_MAX_ATTEMPTS,
  5
)
export const VERIFICATION_LOCKOUT_SECONDS = positiveInteger(
  process.env.VERIFICATION_LOCKOUT_SECONDS,
  60 * 60 // 1 hora
)

export const AUTH_ACTION_RATE_LIMIT_PER_MINUTE = positiveInteger(
  process.env.AUTH_ACTION_RATE_LIMIT_PER_MINUTE,
  10
)

/* -------------------------------------------------------------------------- */
/* Extracción de IP                                                           */
/* -------------------------------------------------------------------------- */

export function getRequestIp(request?: Request | null): string {
  const forwarded = request?.headers?.get('x-forwarded-for')?.split(',')[0]?.trim()
  return forwarded || request?.headers?.get('x-real-ip')?.trim() || 'unknown'
}

/* -------------------------------------------------------------------------- */
/* Rate limiter (Redis + fallback memoria)                                    */
/* -------------------------------------------------------------------------- */

type RateLimitRule = {
  scope: string
  identifier: string
  limit: number
  windowSeconds: number
}

export type RateLimitResult = {
  allowed: boolean
  retryAfterSeconds: number
}

type MemoryCounter = {
  count: number
  expiresAt: number
}

const memoryCounters = new Map<string, MemoryCounter>()
let redisClient: Redis | null = null

function hashIdentifier(value: string) {
  return createHash('sha256').update(value).digest('hex').slice(0, 32)
}

function getRedisClient() {
  const redisUrl = process.env.REDIS_URL?.trim()
  if (!redisUrl) return null
  if (!redisClient) {
    redisClient = new Redis(redisUrl, {
      enableReadyCheck: true,
      lazyConnect: true,
      maxRetriesPerRequest: 1,
      retryStrategy: () => null,
    })
    redisClient.on('error', () => undefined)
  }
  return redisClient
}

async function consumeRedisRule(rule: RateLimitRule, prefix: string): Promise<RateLimitResult> {
  const client = getRedisClient()
  if (!client) throw new Error('Redis no configurado')
  if (client.status === 'wait') await client.connect()

  const windowId = Math.floor(Date.now() / (rule.windowSeconds * 1000))
  const key = `${prefix}:${rule.scope}:${hashIdentifier(rule.identifier)}:${windowId}`
  const result = await client.multi().incr(key).expire(key, rule.windowSeconds + 5).exec()
  const count = Number(result?.[0]?.[1] ?? 0)
  const retryAfterSeconds = rule.windowSeconds - Math.floor((Date.now() / 1000) % rule.windowSeconds)
  return { allowed: count <= rule.limit, retryAfterSeconds }
}

function consumeMemoryRule(rule: RateLimitRule, prefix: string): RateLimitResult {
  const now = Date.now()
  const windowMs = rule.windowSeconds * 1000
  const windowId = Math.floor(now / windowMs)
  const key = `${prefix}:${rule.scope}:${hashIdentifier(rule.identifier)}:${windowId}`
  const current = memoryCounters.get(key)
  const counter = current && current.expiresAt > now
    ? { count: current.count + 1, expiresAt: current.expiresAt }
    : { count: 1, expiresAt: (windowId + 1) * windowMs }

  memoryCounters.set(key, counter)
  if (memoryCounters.size > 5000) {
    for (const [storedKey, stored] of memoryCounters) {
      if (stored.expiresAt <= now) memoryCounters.delete(storedKey)
    }
  }

  return {
    allowed: counter.count <= rule.limit,
    retryAfterSeconds: Math.max(1, Math.ceil((counter.expiresAt - now) / 1000)),
  }
}

export async function consumeRateLimitRule(
  rule: RateLimitRule,
  prefix = 'auth-rate'
): Promise<RateLimitResult> {
  try {
    return await consumeRedisRule(rule, prefix)
  } catch {
    return consumeMemoryRule(rule, prefix)
  }
}

/* -------------------------------------------------------------------------- */
/* Helpers de alto nivel                                                      */
/* -------------------------------------------------------------------------- */

/** Limita intentos de login por IP (ventana deslizante de 1 minuto). */
export function enforceLoginIpRateLimit(ip: string): Promise<RateLimitResult> {
  return consumeRateLimitRule({
    scope: 'login-ip',
    identifier: ip,
    limit: LOGIN_RATE_LIMIT_PER_MINUTE,
    windowSeconds: 60,
  })
}

/** Limita acciones de auth (verify/resend/register/reset) por IP. */
export function enforceAuthActionRateLimit(args: {
  ip: string
  scope: string
  identifier: string
  limit?: number
}): Promise<RateLimitResult> {
  return consumeRateLimitRule({
    scope: args.scope,
    identifier: `${args.ip}:${args.identifier}`,
    limit: args.limit ?? AUTH_ACTION_RATE_LIMIT_PER_MINUTE,
    windowSeconds: 60,
  })
}
