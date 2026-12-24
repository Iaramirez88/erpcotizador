import { prisma } from '@/lib/prisma'
import { registerOperation, makeFieldPicker } from '@/lib/workflows/modules/registry'

/**
 * Módulo `notifications` (F2). Notificación interna a un usuario validado
 * contra la empresa/sede efectiva del run (P12: `CORE.NOTIFICATIONS.CREATE`).
 */
registerOperation({
  key: 'notifications.user.send',
  legacyKeys: ['send_notification'],
  category: 'notifications',
  label: 'Enviar notificación interna',
  capability: { domain: 'CORE', subdomain: 'NOTIFICATIONS', action: 'CREATE' },
  requiredModules: ['NOTIFICACIONES', 'CRM'],
  sideEffects: 'write',
  idempotency: { strategy: 'run-node' },
  fields: [
    { key: 'title', label: 'Título', placeholder: 'Nueva notificación', required: true },
    { key: 'body', label: 'Mensaje', multiline: true, placeholder: '{{mensaje}}' },
    { key: 'actionUrl', label: 'URL de acción', placeholder: '/dashboard/crm/leads' },
    { key: 'actionLabel', label: 'Etiqueta de acción', placeholder: 'Abrir' },
    { key: 'userId', label: 'Usuario (ID, opcional)' },
  ],
  outputKeys: ['notificationId', 'notificationIds', 'delivered'],
  handler: async (ctx) => {
    const pick = makeFieldPicker(ctx.fields, ctx.interpolate)
    const requestedUser = pick('userId')
    const targetUserId = requestedUser ?? (await ctx.requireDataOwner())
    await ctx.requireUserInEmpresaSede(targetUserId)

    const notification = await prisma.notification.create({
      data: {
        type: 'INFO',
        title: pick('title', '{{titulo}}') || 'Notificación de workflow',
        body: pick('body', '{{mensaje}}'),
        actionUrl: pick('actionUrl') ?? null,
        actionLabel: pick('actionLabel') ?? null,
        empresaId: ctx.empresaId,
        sedeId: ctx.sedeId,
        userId: targetUserId,
      },
    })
    return { notificationId: notification.id, notificationIds: [notification.id], delivered: true }
  },
})

/**
 * `notifications.owner.send` (F6, Anexo A.4): notifica al creador del workflow y
 * a los administradores de la empresa que pertenezcan a la sede efectiva del run
 * (validación con `requireUserInEmpresaSede`).
 */
registerOperation({
  key: 'notifications.owner.send',
  legacyKeys: [],
  category: 'notifications',
  label: 'Notificar al responsable y administradores',
  capability: { domain: 'CORE', subdomain: 'NOTIFICATIONS', action: 'CREATE' },
  requiredModules: ['NOTIFICACIONES', 'CRM'],
  sideEffects: 'write',
  idempotency: { strategy: 'run-node' },
  fields: [
    { key: 'title', label: 'Título', placeholder: 'Nueva notificación', required: true },
    { key: 'body', label: 'Mensaje', multiline: true, placeholder: '{{mensaje}}' },
    { key: 'actionUrl', label: 'URL de acción', placeholder: '/dashboard/crm/workflows' },
    { key: 'actionLabel', label: 'Etiqueta de acción', placeholder: 'Abrir' },
    { key: 'includeAdmins', label: 'Incluir administradores', type: 'boolean', placeholder: 'true' },
  ],
  outputKeys: ['notificationIds', 'recipientsCount'],
  handler: async (ctx) => {
    const pick = makeFieldPicker(ctx.fields, ctx.interpolate)
    const title = pick('title', '{{titulo}}') || 'Notificación de workflow'
    const body = pick('body', '{{mensaje}}')
    const actionUrl = pick('actionUrl') ?? null
    const actionLabel = pick('actionLabel') ?? null

    const run = await prisma.workflowRun.findUnique({
      where: { id: ctx.runId },
      select: { workflow: { select: { createdById: true } } },
    })
    const creatorUserId = run?.workflow.createdById ?? null

    const includeAdmins = (pick('includeAdmins', 'true') ?? 'true').toLowerCase() !== 'false'
    const admins = includeAdmins
      ? await prisma.user.findMany({
          where: { empresaId: ctx.empresaId, role: 'ADMIN', suspendedAt: null },
          select: { id: true },
        })
      : []

    const candidates = [
      ...new Set([creatorUserId, ...admins.map((admin) => admin.id)].filter((id): id is string => Boolean(id))),
    ]

    const recipientIds: string[] = []
    for (const userId of candidates) {
      try {
        await ctx.requireUserInEmpresaSede(userId)
        recipientIds.push(userId)
      } catch {
        // Usuarios fuera de la empresa/sede efectiva del run no reciben la notificación.
      }
    }
    if (recipientIds.length === 0) {
      throw new Error('NO_RECIPIENTS: no hay responsables válidos para notificar')
    }

    const notificationIds: string[] = []
    for (const userId of recipientIds) {
      const notification = await prisma.notification.create({
        data: {
          type: 'INFO',
          title,
          body,
          actionUrl,
          actionLabel,
          empresaId: ctx.empresaId,
          sedeId: ctx.sedeId,
          userId,
        },
        select: { id: true },
      })
      notificationIds.push(notification.id)
    }

    return { notificationIds, recipientsCount: recipientIds.length }
  },
})
