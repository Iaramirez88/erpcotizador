import type { Prisma } from '@prisma/client'
import { prisma } from '@/lib/prisma'
import {
  parseActivityType,
  parseLeadSource,
  parseLeadStatus,
  parseOpportunityStage,
  parseTaskStatus,
} from '@/lib/crm'
import { checkPlanLimit } from '@/lib/plan-limits'
import { registerOperation, makeFieldPicker } from '@/lib/workflows/modules/registry'

/**
 * Módulo `crm` — operaciones de ciclo de vida (F6, Anexo A).
 *
 * Amplían el catálogo con lectura/escritura sobre entidades CRM y de clientes.
 * Todas las escrituras se acotan a `empresaId` del run y validan usuarios con
 * `requireUserInEmpresaSede`; no introduce servicios nuevos.
 */

function requiredString(value: string | null, field: string): string {
  if (!value) throw new Error(`Falta el campo obligatorio: ${field}`)
  return value
}

registerOperation({
  key: 'crm.lead.update',
  legacyKeys: [],
  category: 'crm',
  label: 'Actualizar lead',
  capability: { domain: 'CAPTACION', subdomain: 'LEADS', action: 'UPDATE' },
  requiredModules: ['CRM'],
  sideEffects: 'write',
  idempotency: { strategy: 'run-node' },
  fields: [
    { key: 'leadId', label: 'Lead (ID)', required: true },
    { key: 'nombre', label: 'Nombre' },
    { key: 'empresaNombre', label: 'Empresa' },
    { key: 'email', label: 'Correo', type: 'email' },
    { key: 'telefono', label: 'Teléfono' },
    { key: 'documento', label: 'Documento' },
    { key: 'ciudad', label: 'Ciudad' },
    { key: 'notes', label: 'Notas', multiline: true },
    { key: 'serviceInterest', label: 'Producto / interés' },
    { key: 'source', label: 'Fuente' },
  ],
  outputKeys: ['leadId', 'updatedFields'],
  handler: async (ctx) => {
    const pick = makeFieldPicker(ctx.fields, ctx.interpolate)
    const leadId = requiredString(pick('leadId'), 'leadId')

    const lead = await prisma.crmLead.findFirst({
      where: { id: leadId, empresaId: ctx.empresaId },
      select: { id: true },
    })
    if (!lead) throw new Error('LEAD_NOT_FOUND: el lead no existe en la empresa')

    const data: Prisma.CrmLeadUncheckedUpdateInput = {}
    const nombre = pick('nombre')
    if (nombre) data.nombre = nombre
    const empresaNombre = pick('empresaNombre')
    if (empresaNombre) data.empresaNombre = empresaNombre
    const email = pick('email')
    if (email) data.email = email
    const telefono = pick('telefono')
    if (telefono) data.telefono = telefono
    const documento = pick('documento')
    if (documento) data.documento = documento
    const ciudad = pick('ciudad')
    if (ciudad) data.ciudad = ciudad
    const notes = pick('notes')
    if (notes) data.notes = notes
    const serviceInterest = pick('serviceInterest')
    if (serviceInterest) data.serviceInterest = serviceInterest
    const source = parseLeadSource(pick('source'))
    if (source) data.source = source

    const updatedFields = Object.keys(data)
    if (updatedFields.length === 0) throw new Error('Sin cambios: no se configuró ningún campo')

    await prisma.crmLead.update({ where: { id: leadId }, data })
    return { leadId, updatedFields }
  },
})

registerOperation({
  key: 'crm.lead.search',
  legacyKeys: [],
  category: 'crm',
  label: 'Buscar leads',
  capability: { domain: 'CAPTACION', subdomain: 'LEADS', action: 'READ' },
  requiredModules: ['CRM'],
  sideEffects: 'read',
  idempotency: { strategy: 'none' },
  fields: [
    { key: 'query', label: 'Texto (nombre o empresa)' },
    { key: 'email', label: 'Correo', type: 'email' },
    { key: 'telefono', label: 'Teléfono' },
    { key: 'documento', label: 'Documento' },
    { key: 'status', label: 'Estado', placeholder: 'NEW' },
    { key: 'limit', label: 'Límite', type: 'number', placeholder: '10' },
  ],
  outputKeys: ['leads', 'count'],
  handler: async (ctx) => {
    const pick = makeFieldPicker(ctx.fields, ctx.interpolate)
    const query = pick('query')
    const email = pick('email')
    const telefono = pick('telefono')
    const documento = pick('documento')
    const status = parseLeadStatus(pick('status')) as Prisma.CrmLeadWhereInput['status']
    const rawLimit = Number(pick('limit', '10') ?? 10)
    const limit = Number.isFinite(rawLimit) ? Math.min(Math.max(Math.trunc(rawLimit), 1), 25) : 10

    const or: Prisma.CrmLeadWhereInput[] = []
    if (query) {
      or.push({ nombre: { contains: query, mode: 'insensitive' } })
      or.push({ empresaNombre: { contains: query, mode: 'insensitive' } })
    }
    if (email) or.push({ email: { equals: email, mode: 'insensitive' } })
    if (telefono) or.push({ telefono: { contains: telefono } })
    if (documento) or.push({ documento: { equals: documento } })

    const where: Prisma.CrmLeadWhereInput = {
      empresaId: ctx.empresaId,
      ...(status ? { status } : {}),
      ...(or.length > 0 ? { OR: or } : {}),
    }

    const leads = await prisma.crmLead.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      take: limit,
      select: {
        id: true,
        nombre: true,
        empresaNombre: true,
        email: true,
        telefono: true,
        ciudad: true,
        status: true,
        pipelineStageId: true,
        ownerUserId: true,
        createdAt: true,
      },
    })

    return { leads, count: leads.length }
  },
})

registerOperation({
  key: 'crm.lead.assign',
  legacyKeys: [],
  category: 'crm',
  label: 'Asignar lead',
  capability: { domain: 'CAPTACION', subdomain: 'LEADS', action: 'ASSIGN' },
  requiredModules: ['CRM'],
  sideEffects: 'write',
  idempotency: { strategy: 'run-node' },
  fields: [
    { key: 'leadId', label: 'Lead (ID)', required: true },
    { key: 'assignedToUserId', label: 'Responsable (ID de usuario)', required: true },
  ],
  outputKeys: ['leadId', 'assignedToUserId'],
  handler: async (ctx) => {
    const pick = makeFieldPicker(ctx.fields, ctx.interpolate)
    const leadId = requiredString(pick('leadId'), 'leadId')
    const assignedToUserId = requiredString(pick('assignedToUserId'), 'assignedToUserId')
    await ctx.requireUserInEmpresaSede(assignedToUserId)

    const lead = await prisma.crmLead.findFirst({
      where: { id: leadId, empresaId: ctx.empresaId },
      select: { id: true },
    })
    if (!lead) throw new Error('LEAD_NOT_FOUND: el lead no existe en la empresa')

    const assignedByUserId = await ctx.requireDataOwner()
    await prisma.crmLead.update({
      where: { id: leadId },
      data: { ownerUserId: assignedToUserId, assignedAt: new Date(), assignedByUserId },
    })
    return { leadId, assignedToUserId }
  },
})

registerOperation({
  key: 'crm.lead.change_stage',
  legacyKeys: [],
  category: 'crm',
  label: 'Cambiar etapa del lead',
  capability: { domain: 'CAPTACION', subdomain: 'LEADS', action: 'UPDATE' },
  requiredModules: ['CRM'],
  sideEffects: 'write',
  idempotency: { strategy: 'run-node' },
  fields: [
    { key: 'leadId', label: 'Lead (ID)', required: true },
    { key: 'stageId', label: 'Etapa (clave del pipeline)', required: true },
  ],
  outputKeys: ['leadId', 'stageId'],
  handler: async (ctx) => {
    const pick = makeFieldPicker(ctx.fields, ctx.interpolate)
    const leadId = requiredString(pick('leadId'), 'leadId')
    const stageId = requiredString(pick('stageId'), 'stageId')

    const lead = await prisma.crmLead.findFirst({
      where: { id: leadId, empresaId: ctx.empresaId },
      select: { id: true },
    })
    if (!lead) throw new Error('LEAD_NOT_FOUND: el lead no existe en la empresa')

    await prisma.crmLead.update({ where: { id: leadId }, data: { pipelineStageId: stageId } })
    return { leadId, stageId }
  },
})

registerOperation({
  key: 'crm.opportunity.change_stage',
  legacyKeys: [],
  category: 'crm',
  label: 'Cambiar etapa de la oportunidad',
  capability: { domain: 'CAPTACION', subdomain: 'OPPORTUNITIES', action: 'UPDATE' },
  requiredModules: ['CRM'],
  sideEffects: 'write',
  idempotency: { strategy: 'run-node' },
  fields: [
    { key: 'opportunityId', label: 'Oportunidad (ID)', required: true },
    { key: 'stage', label: 'Etapa', placeholder: 'NEW', required: true },
    { key: 'pipelineStageId', label: 'Clave de etapa (pipeline)' },
  ],
  outputKeys: ['opportunityId', 'stage'],
  handler: async (ctx) => {
    const pick = makeFieldPicker(ctx.fields, ctx.interpolate)
    const opportunityId = requiredString(pick('opportunityId'), 'opportunityId')
    const stage = parseOpportunityStage(pick('stage'))
    if (!stage) throw new Error('STAGE_INVALID: la etapa de la oportunidad no es válida')

    const opportunity = await prisma.crmOpportunity.findFirst({
      where: { id: opportunityId, empresaId: ctx.empresaId },
      select: { id: true },
    })
    if (!opportunity) throw new Error('OPPORTUNITY_NOT_FOUND: la oportunidad no existe en la empresa')

    const pipelineStageId = pick('pipelineStageId')
    await prisma.crmOpportunity.update({
      where: { id: opportunityId },
      data: { stage, ...(pipelineStageId ? { pipelineStageId } : {}) },
    })
    return { opportunityId, stage }
  },
})

registerOperation({
  key: 'crm.activity.create',
  legacyKeys: [],
  category: 'crm',
  label: 'Registrar actividad CRM',
  capability: { domain: 'CAPTACION', subdomain: 'ACTIVITIES', action: 'CREATE' },
  requiredModules: ['CRM'],
  sideEffects: 'write',
  idempotency: { strategy: 'run-node' },
  fields: [
    { key: 'type', label: 'Tipo', placeholder: 'NOTE (NOTE / CALL / MEETING / EMAIL / WHATSAPP)' },
    { key: 'summary', label: 'Resumen', required: true, placeholder: '{{resumen}}' },
    { key: 'details', label: 'Detalle', multiline: true, placeholder: '{{mensaje}}' },
    { key: 'leadId', label: 'Lead (ID)' },
    { key: 'opportunityId', label: 'Oportunidad (ID)' },
    { key: 'clienteId', label: 'Cliente (ID)' },
  ],
  outputKeys: ['activityId', 'occurredAt'],
  handler: async (ctx) => {
    const pick = makeFieldPicker(ctx.fields, ctx.interpolate)
    const summary = requiredString(pick('summary', '{{resumen}}'), 'summary')
    const createdById = await ctx.requireDataOwner()
    const type = (parseActivityType(pick('type')) ?? 'NOTE') as Prisma.CrmActivityUncheckedCreateInput['type']

    const activity = await prisma.crmActivity.create({
      data: {
        empresaId: ctx.empresaId,
        sedeId: ctx.sedeId,
        type,
        summary,
        details: pick('details', '{{mensaje}}') ?? null,
        leadId: pick('leadId') ?? null,
        opportunityId: pick('opportunityId') ?? null,
        clienteId: pick('clienteId') ?? null,
        createdById,
      },
    })
    return { activityId: activity.id, occurredAt: activity.occurredAt.toISOString() }
  },
})

registerOperation({
  key: 'crm.customer.create',
  legacyKeys: [],
  category: 'crm',
  label: 'Crear cliente',
  capability: { domain: 'VENTAS', subdomain: 'CUSTOMERS', action: 'CREATE' },
  requiredModules: ['CRM'],
  sideEffects: 'write',
  idempotency: { strategy: 'business-key', keys: ['documento'] },
  fields: [
    { key: 'nombre', label: 'Nombre', required: true, placeholder: '{{nombre}}' },
    { key: 'tipoDocumento', label: 'Tipo de documento', required: true, placeholder: 'CC' },
    { key: 'documento', label: 'Documento', required: true, placeholder: '{{documento}}' },
    { key: 'email', label: 'Correo', type: 'email', placeholder: '{{email}}' },
    { key: 'telefono', label: 'Teléfono', placeholder: '{{telefono}}' },
    { key: 'direccion', label: 'Dirección' },
    { key: 'ciudad', label: 'Ciudad', placeholder: '{{ciudad}}' },
    { key: 'nombreEmpresa', label: 'Empresa', placeholder: '{{empresa}}' },
    { key: 'origen', label: 'Origen', placeholder: 'Workflow' },
  ],
  outputKeys: ['customerId', 'created'],
  handler: async (ctx) => {
    const pick = makeFieldPicker(ctx.fields, ctx.interpolate)
    const nombre = requiredString(pick('nombre', '{{nombre}}'), 'nombre')
    const tipoDocumento = requiredString(pick('tipoDocumento'), 'tipoDocumento')
    const documento = requiredString(pick('documento', '{{documento}}'), 'documento')

    const existing = await prisma.cliente.findUnique({ where: { documento }, select: { id: true } })
    if (existing) return { customerId: existing.id, created: false }

    const limit = await checkPlanLimit(ctx.empresaId, 'CLIENTES_MAX')
    if (!limit.ok) throw new Error(`PLAN_LIMIT_REACHED: ${limit.message}`)

    const cliente = await prisma.cliente.create({
      data: {
        nombre,
        tipoDocumento,
        documento,
        email: pick('email', '{{email}}') ?? null,
        telefono: pick('telefono', '{{telefono}}') ?? null,
        direccion: pick('direccion') ?? null,
        ciudad: pick('ciudad', '{{ciudad}}') ?? null,
        nombreEmpresa: pick('nombreEmpresa', '{{empresa}}') ?? '',
        origen: pick('origen') ?? 'Workflow',
        empresaId: ctx.empresaId,
        sedeId: ctx.sedeId,
      },
      select: { id: true },
    })
    return { customerId: cliente.id, created: true }
  },
})

registerOperation({
  key: 'tasks.task.assign',
  legacyKeys: [],
  category: 'tasks',
  label: 'Asignar tarea CRM',
  capability: { domain: 'CAPTACION', subdomain: 'COMMERCIAL_TASKS', action: 'ASSIGN' },
  requiredModules: ['CRM'],
  sideEffects: 'write',
  idempotency: { strategy: 'run-node' },
  fields: [
    { key: 'taskId', label: 'Tarea (ID)', required: true },
    { key: 'assignedToUserId', label: 'Responsable (ID de usuario)', required: true },
  ],
  outputKeys: ['taskId', 'assignedToUserId'],
  handler: async (ctx) => {
    const pick = makeFieldPicker(ctx.fields, ctx.interpolate)
    const taskId = requiredString(pick('taskId'), 'taskId')
    const assignedToUserId = requiredString(pick('assignedToUserId'), 'assignedToUserId')
    await ctx.requireUserInEmpresaSede(assignedToUserId)

    const task = await prisma.crmTask.findFirst({
      where: { id: taskId, empresaId: ctx.empresaId },
      select: { id: true },
    })
    if (!task) throw new Error('TASK_NOT_FOUND: la tarea no existe en la empresa')

    await prisma.crmTask.update({ where: { id: taskId }, data: { assignedToUserId } })
    return { taskId, assignedToUserId }
  },
})

registerOperation({
  key: 'tasks.task.update_status',
  legacyKeys: [],
  category: 'tasks',
  label: 'Cambiar estado de la tarea CRM',
  capability: { domain: 'CAPTACION', subdomain: 'COMMERCIAL_TASKS', action: 'UPDATE' },
  requiredModules: ['CRM'],
  sideEffects: 'write',
  idempotency: { strategy: 'run-node' },
  fields: [
    { key: 'taskId', label: 'Tarea (ID)', required: true },
    { key: 'status', label: 'Estado', required: true, placeholder: 'OPEN' },
  ],
  outputKeys: ['taskId', 'status'],
  handler: async (ctx) => {
    const pick = makeFieldPicker(ctx.fields, ctx.interpolate)
    const taskId = requiredString(pick('taskId'), 'taskId')
    const status = parseTaskStatus(pick('status'))
    if (!status) throw new Error('STATUS_INVALID: el estado de la tarea no es válido')

    const task = await prisma.crmTask.findFirst({
      where: { id: taskId, empresaId: ctx.empresaId },
      select: { id: true },
    })
    if (!task) throw new Error('TASK_NOT_FOUND: la tarea no existe en la empresa')

    await prisma.crmTask.update({
      where: { id: taskId },
      data: {
        status,
        completedAt: status === 'DONE' ? new Date() : null,
      },
    })
    return { taskId, status }
  },
})
