import { prisma } from '@/lib/prisma'
import { normalizeString, parseOpportunityStage } from '@/lib/crm'
import { findMatchingLead, upsertLeadFromInbound } from '@/lib/crm-lead-capture'
import { registerOperation, makeFieldPicker } from '@/lib/workflows/modules/registry'

/**
 * Módulo `crm` (F2). Registra las operaciones v1 con sus `legacyKeys` y el
 * mismo comportamiento que tenía el motor monolítico (sin cambios de semántica).
 */

registerOperation({
  key: 'crm.lead.create',
  legacyKeys: ['create_lead'],
  category: 'crm',
  label: 'Crear / actualizar lead',
  capability: { domain: 'CAPTACION', subdomain: 'LEADS', action: 'CREATE' },
  requiredModules: ['CRM'],
  sideEffects: 'write',
  idempotency: { strategy: 'business-key', keys: ['documento', 'email', 'phone'] },
  fields: [
    { key: 'nombre', label: 'Nombre', placeholder: '{{nombre}}' },
    { key: 'empresaNombre', label: 'Empresa', placeholder: '{{empresa}}' },
    { key: 'email', label: 'Correo', type: 'email', placeholder: '{{email}}' },
    { key: 'phone', label: 'Teléfono', placeholder: '{{telefono}}' },
    { key: 'document', label: 'Documento', placeholder: '{{documento}}' },
    { key: 'ciudad', label: 'Ciudad', placeholder: '{{ciudad}}' },
    { key: 'producto', label: 'Producto / interés', placeholder: '{{producto}}' },
    { key: 'message', label: 'Mensaje / notas', multiline: true, placeholder: '{{mensaje}}' },
    { key: 'assignedToUserId', label: 'Responsable (ID de usuario)' },
    { key: 'source', label: 'Fuente', placeholder: 'API' },
    { key: 'dedupeMode', label: 'Modo de duplicados', placeholder: 'upsert (always_create | upsert | match_email_phone | skip_if_exists)' },
  ],
  outputKeys: ['leadId', 'created', 'matchedBy', 'isFirstTouch'],
  handler: async (ctx) => {
    const pick = makeFieldPicker(ctx.fields, ctx.interpolate)
    const dataOwner = await ctx.requireDataOwner()

    const nombre = pick('nombre', '{{nombre}}') || '(desde workflow)'
    const empresaNombre = pick('empresaNombre', '{{empresa}}')
    const email = pick('email', '{{email}}')
    const phone = pick('phone', '{{telefono}}')
    const document = pick('document', '{{documento}}')

    const dedupeMode = normalizeString(ctx.fields.dedupeMode) || 'upsert'
    if (dedupeMode === 'skip_if_exists') {
      const existing = await findMatchingLead({
        client: prisma,
        empresaId: ctx.empresaId,
        nombre,
        empresaNombre,
        email,
        phone,
        document,
        eventAt: new Date(),
      })
      if (existing.lead) {
        return { leadId: existing.lead.id, created: false, matchedBy: existing.dedupe?.strategy ?? null }
      }
    }

    const assignedToUserId = pick('assignedToUserId')
    if (assignedToUserId) await ctx.requireUserInEmpresaSede(assignedToUserId)

    const captureDedupeMode: 'auto' | 'email_phone' | 'none' =
      dedupeMode === 'always_create'
        ? 'none'
        : dedupeMode === 'match_email_phone'
          ? 'email_phone'
          : 'auto'

    const result = await upsertLeadFromInbound({
      client: prisma,
      empresaId: ctx.empresaId,
      sedeId: ctx.sedeId,
      createdById: dataOwner,
      ownerUserId: assignedToUserId ?? undefined,
      source: (pick('source') || 'API') as 'API',
      nombre,
      empresaNombre,
      email,
      phone,
      document,
      ciudad: pick('ciudad', '{{ciudad}}'),
      notes: pick('message', '{{mensaje}}'),
      origin: { sourceKey: 'WORKFLOW', sourceLabel: 'Workflow', serviceInterest: pick('producto', '{{producto}}') },
      eventAt: new Date(),
      dedupeMode: captureDedupeMode,
    })
    return { leadId: result.lead.id, created: result.isFirstTouch, matchedBy: null, isFirstTouch: result.isFirstTouch }
  },
})

registerOperation({
  key: 'crm.opportunity.create',
  legacyKeys: ['create_opportunity'],
  category: 'crm',
  label: 'Crear oportunidad',
  capability: { domain: 'CAPTACION', subdomain: 'OPPORTUNITIES', action: 'CREATE' },
  requiredModules: ['CRM'],
  sideEffects: 'write',
  idempotency: { strategy: 'run-node' },
  fields: [
    { key: 'title', label: 'Título', placeholder: '{{titulo}}', required: true },
    { key: 'description', label: 'Descripción', multiline: true, placeholder: '{{descripcion}}' },
    { key: 'stage', label: 'Etapa', placeholder: 'NEW' },
    { key: 'expectedValue', label: 'Valor esperado', type: 'number', placeholder: '0' },
    { key: 'assignedToUserId', label: 'Responsable (ID de usuario)' },
  ],
  outputKeys: ['opportunityId'],
  handler: async (ctx) => {
    const pick = makeFieldPicker(ctx.fields, ctx.interpolate)
    const dataOwner = await ctx.requireDataOwner()
    const requestedAssignee = pick('assignedToUserId')
    const assignedToUserId = requestedAssignee ?? dataOwner
    await ctx.requireUserInEmpresaSede(assignedToUserId)

    const stageRaw = typeof ctx.fields.stage === 'string' ? ctx.fields.stage.trim() : ''
    const stage = parseOpportunityStage(stageRaw ? ctx.interpolate(stageRaw) : undefined)

    const opportunity = await prisma.crmOpportunity.create({
      data: {
        empresaId: ctx.empresaId,
        sedeId: ctx.sedeId,
        title: pick('title', '{{titulo}}') || 'Oportunidad desde workflow',
        description: pick('description', '{{descripcion}}') || null,
        stage: stage ?? 'NEW',
        expectedValue: Number(pick('expectedValue', '0')) || 0,
        probabilityPct: 0,
        assignedToUserId,
        createdById: dataOwner,
      },
    })
    return { opportunityId: opportunity.id }
  },
})

registerOperation({
  key: 'tasks.task.create',
  legacyKeys: ['create_task'],
  category: 'tasks',
  label: 'Crear tarea CRM',
  capability: { domain: 'CAPTACION', subdomain: 'COMMERCIAL_TASKS', action: 'CREATE' },
  requiredModules: ['CRM'],
  sideEffects: 'write',
  idempotency: { strategy: 'run-node' },
  fields: [
    { key: 'title', label: 'Título', placeholder: 'Nueva tarea', required: true },
    { key: 'description', label: 'Descripción', multiline: true, placeholder: '{{descripcion}}' },
    { key: 'priority', label: 'Prioridad', placeholder: 'NORMAL (LOW / NORMAL / HIGH)' },
    { key: 'assignedToUserId', label: 'Responsable (ID de usuario)' },
  ],
  outputKeys: ['taskId'],
  handler: async (ctx) => {
    const pick = makeFieldPicker(ctx.fields, ctx.interpolate)
    const dataOwner = await ctx.requireDataOwner()
    const requestedAssignee = pick('assignedToUserId')
    const assignedToUserId = requestedAssignee ?? dataOwner
    await ctx.requireUserInEmpresaSede(assignedToUserId)

    const priorityRaw = (normalizeString(ctx.fields.priority) || 'NORMAL').toUpperCase()
    const priority = (['LOW', 'NORMAL', 'HIGH'].includes(priorityRaw) ? priorityRaw : 'NORMAL') as 'LOW' | 'NORMAL' | 'HIGH'

    const task = await prisma.crmTask.create({
      data: {
        empresaId: ctx.empresaId,
        sedeId: ctx.sedeId,
        title: pick('title', '{{titulo}}') || 'Tarea desde workflow',
        description: pick('description', '{{descripcion}}'),
        priority,
        assignedToUserId,
        createdById: dataOwner,
      },
    })
    return { taskId: task.id }
  },
})
