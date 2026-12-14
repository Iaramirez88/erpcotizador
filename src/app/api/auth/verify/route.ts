import { NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { sha256Hex, timingSafeEqualHex } from '@/lib/auth-tokens'
import {
  enforceAuthActionRateLimit,
  getRequestIp,
  VERIFICATION_LOCKOUT_SECONDS,
  VERIFICATION_MAX_ATTEMPTS,
  VERIFY_RATE_LIMIT_PER_MINUTE,
} from '@/lib/auth-security'

export async function POST(request: Request) {
  try {
    // Rate limiting por IP: evita brute-force del código de 6 dígitos.
    const ip = getRequestIp(request)
    const limit = await enforceAuthActionRateLimit({
      ip,
      scope: 'verify',
      identifier: 'email-code',
      limit: VERIFY_RATE_LIMIT_PER_MINUTE,
    })
    if (!limit.allowed) {
      return NextResponse.json(
        { error: 'Demasiados intentos. Intenta de nuevo más tarde.' },
        { status: 429, headers: { 'Retry-After': String(limit.retryAfterSeconds) } }
      )
    }

    const body: unknown = await request.json()
    const { email, code } = (body ?? {}) as { email?: unknown; code?: unknown }

    if (typeof email !== 'string' || typeof code !== 'string') {
      return NextResponse.json({ error: 'Email y código son requeridos' }, { status: 400 })
    }

    const normalizedEmail = email.trim().toLowerCase()
    const normalizedCode = code.trim()

    if (!/^[0-9]{6}$/.test(normalizedCode)) {
      return NextResponse.json({ error: 'Código inválido' }, { status: 400 })
    }

    const user = await prisma.user.findUnique({
      where: { email: normalizedEmail },
      select: {
        id: true,
        emailVerified: true,
        verificationFailedAttempts: true,
        verificationLockedUntil: true,
      },
    })
    if (!user) {
      return NextResponse.json({ error: 'Código inválido' }, { status: 400 })
    }

    if (user.emailVerified) {
      return NextResponse.json({ ok: true, verified: true })
    }

    const now = new Date()

    // Bloqueo por intentos fallidos previos (espera de unas horas).
    if (user.verificationLockedUntil && user.verificationLockedUntil > now) {
      const retryAfterSeconds = Math.max(
        1,
        Math.ceil((user.verificationLockedUntil.getTime() - now.getTime()) / 1000)
      )
      return NextResponse.json(
        { error: 'Demasiados intentos fallidos. Tu verificación está bloqueada temporalmente.' },
        { status: 429, headers: { 'Retry-After': String(retryAfterSeconds) } }
      )
    }

    // Limpieza suave de códigos expirados del usuario
    await prisma.emailVerificationCode.deleteMany({
      where: { userId: user.id, expiresAt: { lte: now } },
    })

    const lastCode = await prisma.emailVerificationCode.findFirst({
      where: { userId: user.id, expiresAt: { gt: now } },
      orderBy: { createdAt: 'desc' },
      select: { codeHash: true },
    })

    if (!lastCode) {
      return NextResponse.json({ error: 'Código inválido o expirado' }, { status: 400 })
    }

    const inputHash = sha256Hex(normalizedCode)
    const ok = timingSafeEqualHex(inputHash, lastCode.codeHash)

    if (!ok) {
      const attempts = user.verificationFailedAttempts + 1

      if (attempts >= VERIFICATION_MAX_ATTEMPTS) {
        await prisma.user.update({
          where: { id: user.id },
          data: {
            verificationFailedAttempts: 0,
            verificationLockedUntil: new Date(Date.now() + VERIFICATION_LOCKOUT_SECONDS * 1000),
          },
        })
        return NextResponse.json(
          { error: 'Demasiados intentos fallidos. Tu verificación está bloqueada temporalmente.' },
          { status: 429, headers: { 'Retry-After': String(VERIFICATION_LOCKOUT_SECONDS) } }
        )
      }

      await prisma.user.update({
        where: { id: user.id },
        data: { verificationFailedAttempts: attempts },
      })
      return NextResponse.json({ error: 'Código inválido o expirado' }, { status: 400 })
    }

    await prisma.user.update({
      where: { id: user.id },
      data: {
        emailVerified: now,
        verificationFailedAttempts: 0,
        verificationLockedUntil: null,
      },
    })
    await prisma.emailVerificationCode.deleteMany({ where: { userId: user.id } })

    return NextResponse.json({ ok: true, verified: true })
  } catch (error: unknown) {
    console.error('Error verificando email:', error)
    return NextResponse.json({ error: 'Error al verificar el código' }, { status: 500 })
  }
}
