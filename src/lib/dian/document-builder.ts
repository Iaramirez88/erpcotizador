import type { DianContractDocumentType, DianProviderCode } from './types'

// ============================================================================
// Transformador de documento interno (payload) → formato del proveedor.
//
// El payload interno se crea en la UI POS/DIAN con la forma:
//   { ui: { kind, subType, buyer, items, globalAdjustments, advances,
//           references, notes, totals? } }
//
// Aquí se convierte al JSON específico de cada proveedor. ISFactura usa el
// esquema de POST /DocumentoFE (verificado en la colección Postman).
//
// IMPORTANTE: el mapeo es "best effort" con los datos tributarios disponibles
// hoy (`dianSettings.emisor/numeracion/compradorDefault`). Algunos campos
// fiscales (actividad económica, ubicación completa del receptor, etc.) no
// existen aún en el formulario y se omiten hasta que la UI los capture.
// ============================================================================

type DianSettingsShape = Record<string, unknown>

type InternalItem = {
  codigopropio?: string
  descripcion?: string
  quantity?: number
  unitPrice?: number
  ivaPct?: number
  unitCode?: string
  discountValue?: number
  discountPct?: number
  surchargeValue?: number
  surchargePct?: number
  isFree?: boolean
  commercialValue?: number
}

type InternalNumeracion = {
  tipoDocumento?: string
  prefijo?: string
  desde?: number
  hasta?: number
  nroAutorizacion?: string
  fechaVencimiento?: string
  activo?: boolean
}

const TYPE_TO_TDDOC: Record<DianContractDocumentType, string> = {
  INVOICE: '01',
  CREDIT_NOTE: '91',
  DEBIT_NOTE: '92',
  SUPPORT_DOCUMENT: '05',
  ADJUSTMENT_NOTE: '95',
  ELECTRONIC_INSTRUMENT: '01',
}

const NUMERACION_TO_TDDOC: Record<string, string> = {
  FACTURA_VENTA: '01',
  NOTA_CREDITO: '91',
  NOTA_DEBITO: '92',
}

function asRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === 'object' && !Array.isArray(value) ? (value as Record<string, unknown>) : {}
}

function digits(value: unknown): string {
  return String(value ?? '').replace(/[^0-9]/g, '')
}

/** NIT con DV (ej. "900123456-7") → { nit, dv }. Cédula (10 dígitos) → tddocumento 13. */
function parseDocumento(value: unknown): { tddocumento: number; nit: string } {
  const raw = String(value ?? '').trim()
  const nitWithDv = raw.match(/^(\d{6,12})-(\d)$/)
  if (nitWithDv) return { tddocumento: 31, nit: nitWithDv[1] }
  const plain = raw.replace(/[^0-9]/g, '')
  if (plain.length === 10) return { tddocumento: 13, nit: plain }
  return { tddocumento: 31, nit: plain }
}

function buildUbicacion(direccion: unknown, municipioCodigo: unknown): Record<string, unknown> {
  const ciudad = String(municipioCodigo ?? '')
  return {
    codigopais: 'CO',
    codigolenguaje: 'es',
    codigodepto: ciudad.slice(0, 2) || undefined,
    codigociudad: ciudad || undefined,
    direccion: String(direccion ?? ''),
  }
}

function buildEmisor(emisor: Record<string, unknown>): Record<string, unknown> {
  const responsabilidades = emisor.responsabilidades
  const respArray = Array.isArray(responsabilidades)
    ? responsabilidades.map(String)
    : String(responsabilidades ?? '').split(',').map((s) => s.trim()).filter(Boolean)
  const actividad = emisor.actividadeconomica
  const actividadArray = Array.isArray(actividad)
    ? actividad.map(String).filter(Boolean)
    : String(actividad ?? '').split(',').map((s) => s.trim()).filter(Boolean)

  const result: Record<string, unknown> = {
    tddocumento: 31,
    nit: digits(emisor.nit),
    tdpersona: 1,
    razonsocial: String(emisor.razonSocial ?? ''),
    tdresponsabilidadfiscales: respArray,
    tributoresponsable: String(emisor.regimen ?? '01'),
    ubicacion: buildUbicacion(emisor.direccion, emisor.municipioCodigo),
    ubicacionfiscal: buildUbicacion(emisor.direccion, emisor.municipioCodigo),
    contacto: {
      nombre: String(emisor.razonSocial ?? ''),
      telefono: String(emisor.telefono ?? ''),
      email: String(emisor.correo ?? ''),
    },
  }
  if (actividadArray.length) result.actividadeconomica = actividadArray
  return result
}

function buildReceptor(buyer: Record<string, unknown>): Record<string, unknown> {
  const parsed = parseDocumento(buyer.documento)
  return {
    tddocumento: parsed.tddocumento,
    nit: parsed.nit,
    tdpersona: parsed.tddocumento === 31 ? 1 : 2,
    razonsocial: String(buyer.nombre ?? ''),
    contacto: { email: String(buyer.email ?? '') },
  }
}

function buildItem(item: InternalItem): Record<string, unknown> {
  const qty = Number(item.quantity ?? 0)
  const price = Number(item.unitPrice ?? 0)
  const ivaPct = Number(item.ivaPct ?? 0)
  const base = qty * price
  const tax = Math.round(base * ivaPct) / 100

  const codigo = String(item.codigopropio ?? '').trim()
  return {
    ...(codigo ? { codigopropio: codigo } : {}),
    nombre: [String(item.descripcion ?? '')],
    cantidad: qty,
    unidad: String(item.unitCode ?? 'NIU') || 'NIU',
    precio: price,
    totalbruto: base,
    tributos:
      ivaPct > 0
        ? [{ clase: '01', bporcentaje: true, porcentaje: ivaPct, valorbase: base, valor: tax }]
        : [],
  }
}

function buildResolucion(numeracion: InternalNumeracion | undefined): Record<string, unknown> | undefined {
  if (!numeracion) return undefined
  const res: Record<string, unknown> = {
    numeroresolucion: String(numeracion.nroAutorizacion ?? ''),
    prefijo: String(numeracion.prefijo ?? ''),
    numeroinicial: Number(numeracion.desde ?? 0),
    numerofinal: Number(numeracion.hasta ?? 0),
  }
  if (numeracion.fechaVencimiento) res.fechafinal = numeracion.fechaVencimiento
  return res
}

function findNumeracion(settings: DianSettingsShape, type: DianContractDocumentType): InternalNumeracion | undefined {
  const tddoc = NUMERACION_TO_TDDOC[type] ?? TYPE_TO_TDDOC[type]
  const list = Array.isArray(settings.numeracion) ? (settings.numeracion as InternalNumeracion[]) : []
  const active = list.find((n) => n.activo !== false && NUMERACION_TO_TDDOC[String(n.tipoDocumento ?? '')] === tddoc)
  return active ?? list.find((n) => NUMERACION_TO_TDDOC[String(n.tipoDocumento ?? '')] === tddoc)
}

function computeTotals(ui: Record<string, unknown>, items: InternalItem[]) {
  const totals = asRecord(ui.totals)
  if (typeof totals.total === 'number') {
    return { subtotal: Number(totals.subtotal ?? 0), iva: Number(totals.iva ?? 0), total: Number(totals.total) }
  }
  let subtotal = 0
  let iva = 0
  for (const it of items) {
    const qty = Number(it.quantity ?? 0)
    const price = Number(it.unitPrice ?? 0)
    const ivaPct = Number(it.ivaPct ?? 0)
    const gross = qty * price
    const discountValue = Number(it.discountValue ?? 0)
    const discountPct = Number(it.discountPct ?? 0)
    const surchargeValue = Number(it.surchargeValue ?? 0)
    const surchargePct = Number(it.surchargePct ?? 0)
    const line = gross - discountValue - (gross * discountPct) / 100 + surchargeValue + (gross * surchargePct) / 100
    subtotal += line
    iva += Math.round(line * ivaPct) / 100
  }
  return { subtotal, iva, total: subtotal + iva }
}

function buildIsfacturaDocument(args: {
  type: DianContractDocumentType
  payload: unknown
  settings: DianSettingsShape
  numero?: string | null
}): Record<string, unknown> {
  const ui = asRecord(asRecord(args.payload).ui)
  const settingsEmisor = asRecord(args.settings.emisor)
  const buyer = asRecord(ui.buyer) || asRecord(args.settings.compradorDefault)
  const rawItems = Array.isArray(ui.items) ? (ui.items as InternalItem[]) : []
  const items = rawItems.filter((it) => it.quantity && Number(it.quantity) > 0)

  const total = computeTotals(ui, items).total
  const isfItems = items.map(buildItem)
  const resumen: Record<string, { valor: number; valorbase: number }> = {}
  for (const item of isfItems) {
    const tributos = Array.isArray(item.tributos) ? (item.tributos as Array<Record<string, unknown>>) : []
    for (const t of tributos) {
      const clave = `${String(t.clase)}-${String(t.porcentaje)}`
      if (!resumen[clave]) resumen[clave] = { valor: 0, valorbase: 0 }
      resumen[clave].valor += Number(t.valor ?? 0)
      resumen[clave].valorbase += Number(t.valorbase ?? 0)
    }
  }
  const resumentributos = Object.entries(resumen).map(([clave, acc]) => {
    const [clase, porcentaje] = clave.split('-')
    return { clase, bporcentaje: true, porcentaje: Number(porcentaje), valorbase: acc.valorbase, valor: acc.valor }
  })

  const doc: Record<string, unknown> = {
    tddocumentoelectronico: TYPE_TO_TDDOC[args.type],
    tdoperacionfe: '10',
    numerodocumento: args.numero || '<auto>',
    emisor: buildEmisor(settingsEmisor),
    receptor: buildReceptor(buyer),
    mediosdepago: [{ tdformapago: 1, tdmediopago: '10', valor: total }],
    items: isfItems,
    resumentributos,
    totalapagar: total,
  }

  const resolucion = buildResolucion(findNumeracion(args.settings, args.type))
  if (resolucion) doc.resolucion = resolucion

  const notes = asRecord(ui.notes)
  const notas: string[] = []
  if (notes.description) notas.push(String(notes.description))
  if (notes.businessLine) notas.push(String(notes.businessLine))
  if (notas.length) doc.notas = notas

  return doc
}

export function buildProviderDocument(args: {
  provider: DianProviderCode
  type: DianContractDocumentType
  payload: unknown
  settings: DianSettingsShape
  numero?: string | null
}): unknown {
  if (args.provider === 'ISFACTURA') return buildIsfacturaDocument(args)
  // MOCK y futuros proveedores: se pasa el payload tal cual.
  return args.payload ?? {}
}

