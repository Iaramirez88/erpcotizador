import { sendEmail } from '@/lib/email'
import { renderEmail } from '@/lib/email-template'
import { registerOperation, makeFieldPicker } from '@/lib/workflows/modules/registry'

/**
 * Módulo `email` (F2/F6). Envío 1:1 transaccional (P12): usa `CAPTACION.CHANNELS.EXECUTE`.
 */
registerOperation({
  key: 'email.send',
  legacyKeys: ['send_email'],
  category: 'email',
  label: 'Enviar correo',
  capability: { domain: 'CAPTACION', subdomain: 'CHANNELS', action: 'EXECUTE' },
  requiredModules: ['CRM', 'NOTIFICACIONES'],
  sideEffects: 'send',
  idempotency: { strategy: 'run-node' },
  fields: [
    { key: 'to', label: 'Destinatario', type: 'email', placeholder: '{{email}}', required: true },
    { key: 'subject', label: 'Asunto', placeholder: '{{asunto}}' },
    { key: 'body', label: 'Cuerpo (HTML)', multiline: true, placeholder: '{{mensaje}}' },
  ],
  outputKeys: ['ok', 'status', 'messageId'],
  handler: async (ctx) => {
    const pick = makeFieldPicker(ctx.fields, ctx.interpolate)
    const to = pick('to')
    if (!to) throw new Error('Falta el destinatario (to)')

    const sent = await sendEmail({
      to,
      subject: pick('subject', '{{asunto}}') || 'Notificación',
      html: pick('body', '{{mensaje}}') || '',
    })
    if (!sent.ok) throw new Error(sent.error || 'Fallo el envío de correo')
    return { ok: true, status: 'SENT', messageId: sent.id ?? null }
  },
})

/**
 * `email.send_template` (F6, Anexo A.2): compone el correo con la plantilla de
 * marca existente (`renderEmail` de `email-template.ts`) y lo envía con `sendEmail`.
 * Idempotencia declarativa `business-key` (plantilla + destinatario + run).
 */
registerOperation({
  key: 'email.send_template',
  legacyKeys: [],
  category: 'email',
  label: 'Enviar correo con plantilla',
  capability: { domain: 'CAPTACION', subdomain: 'CHANNELS', action: 'EXECUTE' },
  requiredModules: ['CRM', 'NOTIFICACIONES'],
  sideEffects: 'send',
  idempotency: { strategy: 'business-key', keys: ['templateId', 'to', 'runId'] },
  fields: [
    { key: 'to', label: 'Destinatario', type: 'email', placeholder: '{{email}}', required: true },
    { key: 'templateId', label: 'Identificador de plantilla', placeholder: 'aviso-cotizacion' },
    { key: 'subject', label: 'Asunto', placeholder: '{{asunto}}', required: true },
    { key: 'title', label: 'Título de la plantilla', placeholder: '{{titulo}}' },
    { key: 'preheader', label: 'Preheader', placeholder: '{{resumen}}' },
    { key: 'intro', label: 'Introducción', placeholder: '{{mensaje}}' },
    { key: 'body', label: 'Contenido (HTML)', multiline: true, placeholder: '{{detalle}}' },
    { key: 'ctaLabel', label: 'Texto del botón', placeholder: 'Ver detalle' },
    { key: 'ctaUrl', label: 'URL del botón', placeholder: 'https://…' },
    { key: 'footerNote', label: 'Nota al pie', placeholder: '{{nota}}' },
  ],
  outputKeys: ['messageId', 'templateId', 'status'],
  handler: async (ctx) => {
    const pick = makeFieldPicker(ctx.fields, ctx.interpolate)
    const to = pick('to')
    if (!to) throw new Error('Falta el destinatario (to)')
    const subject = pick('subject', '{{asunto}}')
    if (!subject) throw new Error('Falta el asunto (subject)')

    const templateId = pick('templateId') ?? 'workflow-email'
    const ctaLabel = pick('ctaLabel')
    const ctaUrl = pick('ctaUrl')

    const html = renderEmail({
      title: pick('title', '{{titulo}}') ?? subject,
      preheader: pick('preheader') ?? undefined,
      intro: pick('intro', '{{mensaje}}') ?? undefined,
      bodyHtml: pick('body') ?? undefined,
      cta: ctaUrl ? { label: ctaLabel ?? 'Abrir', href: ctaUrl } : undefined,
      footerNote: pick('footerNote') ?? undefined,
    })

    const sent = await sendEmail({ to, subject, html })
    if (!sent.ok) throw new Error(sent.error || 'Fallo el envío de correo')

    return { messageId: sent.id ?? null, templateId, status: 'SENT' }
  },
})
