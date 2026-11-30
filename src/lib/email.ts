import { Resend } from 'resend'

export function getResendClient() {
  const apiKey = process.env.RESEND_API_KEY
  if (!apiKey) return null
  return new Resend(apiKey)
}

export type SendEmailAttachment = {
  filename: string
  content: Buffer | string
  contentType?: string
}

type SendEmailArgs = {
  to: string | string[]
  subject: string
  html: string
  fromName?: string
  fromEmail?: string
  replyTo?: string
  attachments?: SendEmailAttachment[]
}

/**
 * Dominio heredado que ya no está verificado en Resend. Cualquier remitente que
 * todavía lo referencie (por `EMAIL_FROM` o por un `fromEmail` guardado en la
 * configuración de un canal) se reescribe al dominio vigente para que los envíos
 * no fallen con "domain is not verified".
 */
const LEGACY_EMAIL_DOMAIN = 'sgdigitalordex.com'
const CURRENT_EMAIL_DOMAIN = 'joinclap.com.co'

function normalizeEmailDomain(value: string): string {
  if (!value) return value
  return value.replace(
    new RegExp(`@${LEGACY_EMAIL_DOMAIN.replace(/\./g, '\\.')}`, 'gi'),
    `@${CURRENT_EMAIL_DOMAIN}`
  )
}

/**
 * Remitente por defecto ya normalizado. Úsalo también en las rutas que envían
 * correo directo con `Resend` (cotizaciones, facturas, remisiones) para que no
 * escapen del dominio vigente.
 */
export function getDefaultEmailFrom(): string {
  return normalizeEmailDomain(process.env.EMAIL_FROM || 'Joinclap <no-reply@joinclap.com.co>')
}

function resolveFromAddress(fromName?: string, fromEmail?: string) {
  const baseFrom = normalizeEmailDomain(
    process.env.EMAIL_FROM || 'Joinclap <no-reply@joinclap.com.co>'
  )
  const name = (fromName || '').trim()
  const email = normalizeEmailDomain((fromEmail || '').trim())

  // Remitente dinámico por empresa: si viene un correo propio válido se usa completo.
  if (/^[^\s@]+@[^\s@]+$/.test(email)) {
    return name ? `${name} <${email}>` : email
  }

  if (!name) return baseFrom

  const match = /<([^>]+)>/.exec(baseFrom)
  if (match) return `${name} <${match[1]}>`
  if (/^[^\s@]+@[^\s@]+$/.test(baseFrom)) return `${name} <${baseFrom}>`
  return baseFrom
}

export async function sendEmail(args: SendEmailArgs) {
  const resend = getResendClient()
  if (!resend) {
    return {
      ok: false as const,
      status: 500,
      error: 'Email no configurado (falta RESEND_API_KEY).',
    }
  }

  const from = resolveFromAddress(args.fromName, args.fromEmail)

  const { data, error } = await resend.emails.send({
    from,
    to: args.to,
    subject: args.subject,
    html: args.html,
    ...(args.replyTo ? { reply_to: args.replyTo } : {}),
    ...(args.attachments?.length
      ? {
          attachments: args.attachments.map((attachment) => ({
            filename: attachment.filename,
            content: attachment.content,
            content_type: attachment.contentType,
          })),
        }
      : {}),
  })

  if (error) {
    const statusCode =
      typeof (error as unknown as { statusCode?: unknown }).statusCode === 'number'
        ? (error as unknown as { statusCode: number }).statusCode
        : 500
    const message =
      typeof (error as unknown as { message?: unknown }).message === 'string'
        ? (error as unknown as { message: string }).message
        : 'Error al enviar el correo'

    return { ok: false as const, status: statusCode, error: message }
  }

  return { ok: true as const, id: data?.id }
}
