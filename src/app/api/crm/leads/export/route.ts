import { NextResponse } from 'next/server'
import type { CrmLeadLifecycleStatus, CrmLeadScoreBand, CrmLeadSource, CrmLeadStatus, Prisma } from '@prisma/client'
import { prisma } from '@/lib/prisma'
import { requireCapabilityAccess } from '@/lib/api-rbac'
import { normalizeString } from '@/lib/crm'
import { buildCrmScopeWhere, resolveCrmRequestScope } from '@/lib/crm-scope'
import { buildXlsxBuffer, formatDateForFilename } from '@/lib/excel-export'

export const runtime = 'nodejs'

const CRM_LEAD_STATUSES: CrmLeadStatus[] = ['NEW', 'CONTACTED', 'QUALIFIED', 'LOST', 'CONVERTED']
const CRM_LEAD_SOURCES: CrmLeadSource[] = ['WEB', 'REFERIDO', 'WHATSAPP', 'LLAMADA', 'IMPORT', 'OTRO', 'GOOGLE_ADS', 'META_ADS', 'LANDING_PAGE', 'API', 'EVENTO', 'ORGANICO']
const LIFECYCLE_STATUSES: CrmLeadLifecycleStatus[] = ['NEW', 'PENDING_REVIEW', 'NURTURING', 'QUALIFIED', 'SALES_ASSIGNED', 'CONVERTED', 'DISCARDED', 'DO_NOT_CONTACT']
const SCORE_BANDS: CrmLeadScoreBand[] = ['COLD', 'WARM', 'HOT']

const VIEW_STATUSES: Record<string, CrmLeadLifecycleStatus[]> = {
  new: ['NEW'],
  pending: ['NEW', 'PENDING_REVIEW'],
  nurturing: ['NURTURING'],
  qualified: ['QUALIFIED'],
  assigned: ['SALES_ASSIGNED'],
  converted: ['CONVERTED'],
  discarded: ['DISCARDED'],
  do_not_contact: ['DO_NOT_CONTACT'],
}

const STAGE_TO_LIFECYCLES: Record<string, CrmLeadLifecycleStatus[]> = {
  new_leads: ['NEW'],
  contacted: ['PENDING_REVIEW', 'NURTURING'],
  qualified: ['QUALIFIED'],
  call_scheduled: ['SALES_ASSIGNED'],
  closed: ['CONVERTED'],
  lost: ['DISCARDED', 'DO_NOT_CONTACT'],
}

const EXPORT_COLUMNS = [
  'nombre',
  'empresaNombre',
  'email',
  'telefono',
  'celular',
  'ciudad',
  'source',
  'sourceLabel',
  'lifecycleStatus',
  'status',
  'score',
  'scoreBand',
  'serviceInterest',
  'campaignName',
  'formName',
  'responsable',
  'createdAt',
  'lastActivityAt',
] as const

const TEMPLATE_TEST_ROW: Record<string, string> = {
  nombre: 'Juan Pérez',
  empresaNombre: 'Empresa Demo',
  email: 'juan.perez@ejemplo.com',
  telefono: '3001234567',
  celular: '3107654321',
  ciudad: 'Bogotá',
  source: 'IMPORT',
  sourceLabel: 'Importación',
  lifecycleStatus: 'NEW',
  status: 'NEW',
  score: '0',
  scoreBand: 'COLD',
  serviceInterest: 'Cotización',
  campaignName: '',
  formName: '',
  responsable: '',
  createdAt: new Date().toISOString(),
  lastActivityAt: '',
}

function parseList(value: string | null): string[] {
  return normalizeString(value).split(',').map((item) => item.trim()).filter(Boolean)
}

function parseDate(value: string | null): Date | null {
  const raw = normalizeString(value)
  if (!raw) return null
  const parsed = new Date(raw)
  return Number.isNaN(parsed.getTime()) ? null : parsed
}

function csvEscape(value: unknown): string {
  const s = value == null ? '' : String(value)
  if (/[",\n\r]/.test(s)) return `"${s.replace(/"/g, '""')}"`
  return s
}

function buildCsv(rows: Array<Record<string, unknown>>): string {
  const header = EXPORT_COLUMNS.join(',')
  const lines = rows.map((row) => EXPORT_COLUMNS.map((column) => csvEscape(row[column])).join(','))
  return `\uFEFF${header}\n${lines.join('\n')}`
}

function toRow(lead: {
  nombre: string
  empresaNombre: string | null
  email: string | null
  telefono: string | null
  celular: string | null
  ciudad: string | null
  source: CrmLeadSource
  sourceLabel: string | null
  lifecycleStatus: CrmLeadLifecycleStatus
  status: CrmLeadStatus
  score: number
  scoreBand: CrmLeadScoreBand
  serviceInterest: string | null
  campaignName: string | null
  formName: string | null
  ownerUser: { name: string | null; email: string } | null
  createdAt: Date
  lastActivityAt: Date | null
}): Record<string, string> {
  return {
    nombre: lead.nombre,
    empresaNombre: lead.empresaNombre ?? '',
    email: lead.email ?? '',
    telefono: lead.telefono ?? '',
    celular: lead.celular ?? '',
    ciudad: lead.ciudad ?? '',
    source: lead.source,
    sourceLabel: lead.sourceLabel ?? '',
    lifecycleStatus: lead.lifecycleStatus,
    status: lead.status,
    score: String(lead.score),
    scoreBand: lead.scoreBand,
    serviceInterest: lead.serviceInterest ?? '',
    campaignName: lead.campaignName ?? '',
    formName: lead.formName ?? '',
    responsable: lead.ownerUser?.name || lead.ownerUser?.email || '',
    createdAt: lead.createdAt.toISOString(),
    lastActivityAt: lead.lastActivityAt?.toISOString() ?? '',
  }
}

export async function GET(request: Request) {
  try {
    const access = await requireCapabilityAccess({ domain: 'CAPTACION', subdomain: 'LEADS', action: 'READ', scope: 'SEDE' })
    if (!access.ok) return access.response

    const { searchParams } = new URL(request.url)
    const scope = await resolveCrmRequestScope(access, { subdomain: 'LEADS', action: 'READ' })

    const format = normalizeString(searchParams.get('format')).toLowerCase() === 'xlsx' ? 'xlsx' : 'csv'
    const isTemplate = normalizeString(searchParams.get('template')) === '1'
    const ids = parseList(searchParams.get('ids'))

    if (isTemplate) {
      const rows = [TEMPLATE_TEST_ROW]
      const filename = `plantilla-leads-${formatDateForFilename()}.${format}`
      if (format === 'xlsx') {
        const buffer = await buildXlsxBuffer([{ name: 'Leads', rows }])
        return new NextResponse(new Uint8Array(buffer), {
          headers: {
            'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
            'Content-Disposition': `attachment; filename="${filename}"`,
          },
        })
      }
      return new NextResponse(buildCsv(rows), {
        headers: {
          'Content-Type': 'text/csv;charset=utf-8',
          'Content-Disposition': `attachment; filename="${filename}"`,
        },
      })
    }

    const q = normalizeString(searchParams.get('q') ?? searchParams.get('search'))
    const view = normalizeString(searchParams.get('view')).toLowerCase()
    const stage = normalizeString(searchParams.get('stage'))
    const lifecycleStatuses = parseList(searchParams.get('lifecycleStatus'))
      .map((item) => item.toUpperCase() as CrmLeadLifecycleStatus)
      .filter((item) => LIFECYCLE_STATUSES.includes(item))
    const statuses = parseList(searchParams.get('status'))
      .map((item) => item.toUpperCase() as CrmLeadStatus)
      .filter((item) => CRM_LEAD_STATUSES.includes(item))
    const sources = parseList(searchParams.get('source'))
      .map((item) => item.toUpperCase() as CrmLeadSource)
      .filter((item) => CRM_LEAD_SOURCES.includes(item))
    const scoreBands = parseList(searchParams.get('scoreBand'))
      .map((item) => item.toUpperCase() as CrmLeadScoreBand)
      .filter((item) => SCORE_BANDS.includes(item))

    const sourceKey = normalizeString(searchParams.get('sourceKey'))
    const formId = normalizeString(searchParams.get('formId'))
    const campaignName = normalizeString(searchParams.get('campaignName'))
    const serviceInterest = normalizeString(searchParams.get('serviceInterest'))
    const ownerUserId = normalizeString(searchParams.get('ownerUserId'))
    const unassigned = normalizeString(searchParams.get('unassigned')) === '1'
    const createdFrom = parseDate(searchParams.get('createdFrom'))
    const createdTo = parseDate(searchParams.get('createdTo'))

    const baseAnd: Prisma.CrmLeadWhereInput[] = [
      { empresaId: access.empresaId },
      buildCrmScopeWhere(scope, 'lead') as Prisma.CrmLeadWhereInput,
    ]

    if (ids.length) baseAnd.push({ id: { in: ids } })

    if (q) {
      baseAnd.push({
        OR: [
          { nombre: { contains: q, mode: 'insensitive' } },
          { empresaNombre: { contains: q, mode: 'insensitive' } },
          { email: { contains: q, mode: 'insensitive' } },
          { documento: { contains: q, mode: 'insensitive' } },
        ],
      })
    }
    if (statuses.length) baseAnd.push({ status: { in: statuses } })
    if (sources.length) baseAnd.push({ source: { in: sources } })
    if (sourceKey) baseAnd.push({ sourceKey })
    if (formId) baseAnd.push({ formId })
    if (campaignName) baseAnd.push({ campaignName: { contains: campaignName, mode: 'insensitive' } })
    if (serviceInterest) baseAnd.push({ serviceInterest: { contains: serviceInterest, mode: 'insensitive' } })
    if (ownerUserId) baseAnd.push({ ownerUserId })
    if (scoreBands.length) baseAnd.push({ scoreBand: { in: scoreBands } })
    if (createdFrom) baseAnd.push({ createdAt: { gte: createdFrom } })
    if (createdTo) baseAnd.push({ createdAt: { lte: createdTo } })
    if (unassigned) baseAnd.push({ ownerUserId: null })

    const and = [...baseAnd]
    const lifecycleFilter = lifecycleStatuses.length > 0 ? lifecycleStatuses : view && VIEW_STATUSES[view] ? VIEW_STATUSES[view] : null
    if (lifecycleFilter) and.push({ lifecycleStatus: { in: lifecycleFilter } })
    if (stage) {
      const stageLifecycles = STAGE_TO_LIFECYCLES[stage] ?? []
      and.push({
        OR: [
          { pipelineStageId: stage },
          ...(stageLifecycles.length ? [{ pipelineStageId: null, lifecycleStatus: { in: stageLifecycles } }] : []),
        ],
      })
    }

    const rows = await prisma.crmLead.findMany({
      where: { AND: and },
      orderBy: [{ createdAt: 'desc' }],
      take: 5000,
      select: {
        nombre: true,
        empresaNombre: true,
        email: true,
        telefono: true,
        celular: true,
        ciudad: true,
        source: true,
        sourceLabel: true,
        lifecycleStatus: true,
        status: true,
        score: true,
        scoreBand: true,
        serviceInterest: true,
        campaignName: true,
        formName: true,
        ownerUser: { select: { name: true, email: true } },
        createdAt: true,
        lastActivityAt: true,
      },
    })

    const exportRows = rows.map(toRow)
    const filename = `leads-${formatDateForFilename()}.${format}`

    if (format === 'xlsx') {
      const buffer = await buildXlsxBuffer([{ name: 'Leads', rows: exportRows }])
      return new NextResponse(new Uint8Array(buffer), {
        headers: {
          'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
          'Content-Disposition': `attachment; filename="${filename}"`,
        },
      })
    }

    return new NextResponse(buildCsv(exportRows), {
      headers: {
        'Content-Type': 'text/csv;charset=utf-8',
        'Content-Disposition': `attachment; filename="${filename}"`,
      },
    })
  } catch (error) {
    console.error('Error exportando leads CRM:', error)
    return NextResponse.json({ error: 'Error exportando leads CRM' }, { status: 500 })
  }
}

