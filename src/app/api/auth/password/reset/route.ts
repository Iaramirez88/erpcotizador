import { NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { randomToken, sha256Hex } from '@/lib/auth-tokens'
import { sendEmail } from '@/lib/email'
import { renderEmail, renderEmailLink } from '@/lib/email-template'
import { getRequestBaseUrl } from '@/lib/app-url'
import { enforceAuthActionRateLimit, getRequestIp } from '@/lib/auth-security'

type PasswordResetTokenDelegate = {
  deleteMany: (args: unknown) => unknown
  create: (args: unknown) => unknown
}

function getPasswordResetTokenDelegate(): PasswordResetTokenDelegate | null {
  const delegate = (prisma as unknown as Record<string, unknown>)[
    'passwordResetToken'
  ] as PasswordResetTokenDelegate | undefined
  if (!delegate) return null
  if (typeof delegate.deleteMany !== 'function') return null
  if (typeof delegate.create !== 'function') return null
  return delegate
}

export async function POST(request: Request) {
  try {
    // Rate limiting por IP: evita spam de correos de restablecimiento.
    const ip = getRequestIp(request)
    const limit = await enforceAuthActionRateLimit({ ip, scope: 'password-reset', identifier: 'forgot' })
    if (!limit.allowed) {
      return NextResponse.json(
        { error: 'Demasiados intentos. Intenta de nuevo más tarde.' },
        { status: 429, headers: { 'Retry-After': String(limit.retryAfterSeconds) } }
      )
    }

    const passwordResetToken = getPasswordResetTokenDelegate()

    const body: unknown = await request.json()
    const { email } = (body ?? {}) as { email?: unknown }

    if (typeof email !== 'string') {
      return NextResponse.json({ error: 'Email es requerido' }, { status: 400 })
    }

    const normalizedEmail = email.trim().toLowerCase()

    const user = await prisma.user.findUnique({
      where: { email: normalizedEmail },
      select: { id: true, empresa: { select: { nombre: true } } },
    })

    // Respuesta genérica para evitar enumeración
    if (!user) {
      return NextResponse.json({ ok: true, message: 'Si tu cuenta existe, enviaremos un correo con instrucciones.' })
    }

    const token = randomToken(32)
    const tokenHash = sha256Hex(token)
    const expiresAt = new Date(Date.now() + 60 * 60 * 1000) // 1 hora

    if (passwordResetToken) {
      await passwordResetToken.deleteMany({ where: { userId: user.id } })
      await passwordResetToken.create({
        data: {
          userId: user.id,
          email: normalizedEmail,
          tokenHash,
          expiresAt,
        },
      })
    } else {
      // Fallback robusto cuando el servidor aún corre con un Prisma Client viejo.
      const id = randomToken(12)
      const createdAt = new Date()

      try {
        await prisma.$executeRaw`
          DELETE FROM "password_reset_tokens" WHERE "userId" = ${user.id}
        `
        await prisma.$executeRaw`
          INSERT INTO "password_reset_tokens" ("id", "userId", "email", "tokenHash", "expiresAt", "createdAt")
          VALUES (${id}, ${user.id}, ${normalizedEmail}, ${tokenHash}, ${expiresAt}, ${createdAt})
        `
      } catch (e: unknown) {
        console.error('Fallback SQL password_reset_tokens falló:', e)
        return NextResponse.json(
          {
            error:
              'No se pudo crear el token de restablecimiento. Verifica que la migración `20260114180000_auth_verification_reset` esté aplicada y reinicia el servidor.',
          },
          { status: 500 }
        )
      }
    }

    const origin = getRequestBaseUrl(request) || new URL(request.url).origin
    const resetUrl = `${origin}/auth/reset-password?token=${encodeURIComponent(token)}`

    const empresaNombre = (user.empresa?.nombre ?? '').trim()
    const subject = empresaNombre ? `Restablecer contraseña · ${empresaNombre} · Joinclap` : 'Restablecer contraseña · Joinclap'

    const html = renderEmail({
      title: 'Restablecimiento de contraseña',
      preheader: 'Enlace para restablecer tu contraseña (expira en 1 hora).',
      intro: 'Recibimos una solicitud para restablecer tu contraseña.',
      bodyHtml: `
        <p style="margin:0 0 12px; color:#374151;">Usa el botón para crear una nueva contraseña.</p>
        <p style="margin:0 0 12px; color:#374151;">Si el botón no funciona, abre este enlace: ${renderEmailLink(resetUrl)}</p>
        <p style="margin:0; color:#6B7280; font-size:12px;">Este enlace expira en 1 hora.</p>
      `,
      cta: { label: 'Restablecer contraseña', href: resetUrl },
      footerNote: 'Si no fuiste tú, puedes ignorar este correo.',
    })

    const send = await sendEmail({ to: normalizedEmail, subject, html })

    if (!send.ok) {
      if (process.env.NODE_ENV !== 'production') {
        return NextResponse.json({
          ok: true,
          message: 'No se pudo enviar el correo (modo dev). Usa el link dev para continuar.',
          debugResetUrl: resetUrl,
          emailError: send.error,
        })
      }

      return NextResponse.json({ error: 'No se pudo enviar el correo de restablecimiento. Intenta nuevamente.' }, { status: 500 })
    }

    if (process.env.NODE_ENV !== 'production') {
      return NextResponse.json({
        ok: true,
        message: 'Si tu cuenta existe, enviaremos un correo con instrucciones.',
        debugResetUrl: resetUrl,
        emailId: send.id,
      })
    }

    return NextResponse.json({ ok: true, message: 'Si tu cuenta existe, enviaremos un correo con instrucciones.' })
  } catch (error: unknown) {
    console.error('Error solicitando reset:', error)
    return NextResponse.json({ error: 'Error al solicitar el restablecimiento' }, { status: 500 })
  }
}
