import { NextRequest, NextResponse } from 'next/server'
import { Buffer } from 'node:buffer'
import { prisma } from '@/lib/prisma'
import Papa from 'papaparse'
import ExcelJS from 'exceljs'
import { requireApiAccess } from '@/lib/api-rbac'
import { ClienteSegmento, ModuleKey, TipoMaterial, type CrmLeadSource } from '@prisma/client'
import { ensureLeadCaptureIdentity } from '@/lib/crm-lead-capture'

export const runtime = 'nodejs'

type ImportModule = 'clientes' | 'proveedores' | 'materiales' | 'compras' | 'ordenes' | 'leads'

interface RouteContext {
  params: Promise<{ module: string }>
}

type ExcelLoadBuffer = Parameters<ExcelJS.Workbook['xlsx']['load']>[0]

function asString(value: unknown) {
  return typeof value === 'string' ? value : value == null ? '' : String(value)
}

function normalizeKey(key: string) {
  return key
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim()
    .replace(/\s+/g, '_')
    .replace(/[^a-z0-9_]/g, '')
}

function normalizeEnumKey(value: string) {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toUpperCase()
    .trim()
    .replace(/\s+/g, '_')
    .replace(/[^A-Z0-9_]/g, '_')
    .replace(/_+/g, '_')
    .replace(/^_+|_+$/g, '')
}

function coerceTipoMaterial(value: unknown): TipoMaterial | null {
  const raw = asString(value).trim()
  if (!raw) return null
  const normalized = normalizeEnumKey(raw)
  const variants = new Set<string>([
    normalized,
    normalized.replace(/^ONEWAY$/, 'ONE_WAY'),
    normalized.replace(/^ONE_WAY_VISION$/, 'ONE_WAY'),
  ])
  for (const v of variants) {
    if (Object.values(TipoMaterial).includes(v as TipoMaterial)) return v as TipoMaterial
  }
  return null
}

function parseNumber(value: unknown, fallback = 0) {
  if (typeof value === 'number' && Number.isFinite(value)) return value
  const s = asString(value).trim()
  if (!s) return fallback
  // Soporta 1.234,56 / 1,234.56 / 1234
  const cleaned = s
    .replace(/\$/g, '')
    .replace(/\s/g, '')
    .replace(/\.(?=\d{3}(\D|$))/g, '')
    .replace(',', '.')
    .replace(/[^0-9.-]/g, '')
  const num = Number(cleaned)
  return Number.isFinite(num) ? num : fallback
}

function parseBoolean(value: unknown, fallback = true) {
  if (typeof value === 'boolean') return value
  const s = asString(value).trim().toLowerCase()
  if (!s) return fallback
  if (['1', 'true', 'si', 'sí', 'y', 'yes', 'activo'].includes(s)) return true
  if (['0', 'false', 'no', 'n', 'inactive', 'inactivo'].includes(s)) return false
  return fallback
}

function normalizeUnidadMedida(value: unknown) {
  const s = asString(value).trim().toLowerCase()
  if (!s) return ''
  const cleaned = s.replace(//g, '2').replace(//g, '3')
  if (['m2', 'm²', 'metro2', 'metro_cuadrado', 'metrocuadrado', 'm2s'].includes(cleaned)) return 'm2'
  if (['ml', 'm', 'metro', 'metro_lineal', 'metrolineal', 'lineal'].includes(cleaned)) return 'ml'
  if (['unidad', 'und', 'u', 'unid', 'pieza', 'pza'].includes(cleaned)) return 'unidad'
  if (['fisico', 'físico', 'producto_fisico', 'producto', 'merchandising', 'promo', 'promocional', 'promocionales'].includes(cleaned)) return 'unidad'
  if (['metraje', 'metrado', 'material', 'rollo'].includes(cleaned)) return 'm2'
  return cleaned
}

function resolveUnidadMedida(inputUnidad: unknown, tipoProducto: unknown) {
  const u = normalizeUnidadMedida(inputUnidad)
  if (u === 'm2' || u === 'ml' || u === 'unidad') return u
  const t = normalizeUnidadMedida(tipoProducto)
  if (t === 'm2' || t === 'ml' || t === 'unidad') return t
  return 'unidad'
}

function isAllowedModule(m: string): m is ImportModule {
  return ['clientes', 'proveedores', 'materiales', 'compras', 'ordenes', 'leads'].includes(m)
}

function sniffExt(filename: string) {
  const lower = filename.toLowerCase()
  if (lower.endsWith('.csv')) return 'csv'
  if (lower.endsWith('.xlsx')) return 'xlsx'
  return ''
}

function normalizeWorksheetValue(value: ExcelJS.CellValue | undefined): unknown {
  if (value == null) return ''
  if (typeof value === 'object') {
    if ('text' in value && typeof value.text === 'string') return value.text
    if ('result' in value) return value.result ?? ''
    if ('formula' in value && 'result' in value) return value.result ?? ''
    if (value instanceof Date) return value.toISOString()
  }
  return value
}

async function parseRows(file: File): Promise<{ rows: Record<string, unknown>[]; warnings: string[] }>
{
  const warnings: string[] = []
  const ext = sniffExt(file.name)
  const buf = Buffer.from(await file.arrayBuffer())

  if (ext === 'csv' || file.type.includes('csv') || file.type.includes('text')) {
    const text = buf.toString('utf8')
    const parsed = Papa.parse<Record<string, unknown>>(text, { header: true, skipEmptyLines: true })
    if (parsed.errors?.length) {
      warnings.push(...parsed.errors.slice(0, 10).map((e) => `${e.code}: ${e.message}`))

      const hasFieldCountErrors = parsed.errors.some((e) => e.code === 'TooManyFields' || e.code === 'TooFewFields')
      if (hasFieldCountErrors) {
        warnings.push(
          'El CSV parece tener comas dentro de campos sin comillas (p.ej. "1,50" o listas con comas). ' +
            'Recomendado: subir el archivo como .xlsx, o encerrar esos campos entre comillas ("").'
        )
      }
    }
    const data = (parsed.data || []).filter((r) => r && Object.keys(r).length > 0)
    return { rows: data, warnings }
  }

  if (ext === 'xlsx') {
    const workbook = new ExcelJS.Workbook()
    await workbook.xlsx.load(buf as unknown as ExcelLoadBuffer)
    const worksheet = workbook.worksheets[0]
    if (!worksheet) return { rows: [], warnings: ['Archivo Excel sin hojas'] }

    const headerRow = worksheet.getRow(1)
    const headerValues = Array.isArray(headerRow.values)
      ? (headerRow.values.slice(1) as ExcelJS.CellValue[])
      : []
    const headers = headerValues.map((value: ExcelJS.CellValue) =>
      asString(normalizeWorksheetValue(value)).trim()
    )

    const json: Record<string, unknown>[] = []

    worksheet.eachRow((row, rowNumber) => {
      if (rowNumber === 1) return

      const record: Record<string, unknown> = {}
      let hasContent = false

      headers.forEach((header: string, index: number) => {
        if (!header) return
        const value = normalizeWorksheetValue(row.getCell(index + 1).value)
        const normalizedValue = value == null ? '' : value
        record[header] = normalizedValue
        if (asString(normalizedValue).trim() !== '') hasContent = true
      })

      if (hasContent) json.push(record)
    })

    return { rows: json, warnings }
  }

  return { rows: [], warnings: ['Formato no soportado. Sube .csv o .xlsx'] }
}

function mapRow(row: Record<string, unknown>, aliases: Record<string, readonly string[]>) {
  const normalized: Record<string, unknown> = {}
  const rawEntries = Object.entries(row)
  const keyToValue: Record<string, unknown> = {}
  for (const [k, v] of rawEntries) keyToValue[normalizeKey(k)] = v

  for (const [field, keys] of Object.entries(aliases)) {
    for (const key of keys) {
      const v = keyToValue[normalizeKey(key)]
      if (v !== undefined && asString(v).trim() !== '') {
        normalized[field] = v
        break
      }
    }
  }
  return normalized
}

export async function POST(req: NextRequest, context: RouteContext) {
  const { module: moduleParam } = await context.params
  if (!isAllowedModule(moduleParam)) {
    return NextResponse.json({ success: false, error: 'Módulo inválido' }, { status: 400 })
  }

  const moduleKey: ModuleKey =
    moduleParam === 'clientes'
      ? 'CLIENTES'
      : moduleParam === 'proveedores'
        ? 'PROVEEDORES'
        : moduleParam === 'materiales'
          ? 'MATERIALES'
          : moduleParam === 'compras'
            ? 'COMPRAS'
            : moduleParam === 'leads'
              ? 'CRM'
              : 'ORDENES'

  const access = await requireApiAccess(moduleKey, 'WRITE')
  if (!access.ok) return access.response

  const userId = access.userId
  const sedeId = access.sedeId

  const form = await req.formData().catch(() => null)
  const file = form?.get('file')
  const dryRun = String(form?.get('dryRun') ?? '').toLowerCase() === 'true'

  if (!file || !(file instanceof File)) {
    return NextResponse.json({ success: false, error: 'Archivo requerido (file)' }, { status: 400 })
  }

    const empresaId = access.empresaId

  const { rows, warnings } = await parseRows(file)
  if (rows.length === 0) {
    return NextResponse.json({ success: false, error: 'No se detectaron filas para importar', warnings }, { status: 400 })
  }

  const errors: Array<{ row: number; error: string }> = []

  if (moduleParam === 'clientes') {
    const aliases = {
      nombre: ['nombre', 'cliente', 'razon_social', 'razon', 'empresa'],
      tipoDocumento: ['tipodocumento', 'tipo_documento', 'tipo'],
      documento: ['documento', 'nit', 'cedula', 'cc'],
      email: ['email', 'correo'],
      telefono: ['telefono', 'tel'],
      celular: ['celular', 'movil', 'mobile'],
      direccion: ['direccion'],
      ciudad: ['ciudad'],
      departamento: ['departamento'],
      segmento: ['segmento'],
    } as const

    const data = rows
      .map((r, i) => ({ idx: i + 2, raw: r, mapped: mapRow(r, aliases) }))
      .map(({ idx, mapped }) => {
        const nombre = asString(mapped.nombre).trim()
        const documento = asString(mapped.documento).trim()
        const tipoDocumento = asString(mapped.tipoDocumento || 'NIT').trim() || 'NIT'
        if (!nombre || !documento) {
          errors.push({ row: idx, error: 'Faltan campos requeridos: nombre, documento' })
          return null
        }

        let segmento: ClienteSegmento | null = null
        const segmentoRaw = asString(mapped.segmento).trim().toUpperCase()
        if (segmentoRaw) {
          if (Object.values(ClienteSegmento).includes(segmentoRaw as ClienteSegmento)) {
            segmento = segmentoRaw as ClienteSegmento
          } else {
            errors.push({ row: idx, error: `Segmento inválido: ${segmentoRaw}` })
            return null
          }
        }
        return {
          nombre,
          tipoDocumento,
          documento,
          email: asString(mapped.email).trim() || null,
          telefono: asString(mapped.telefono).trim() || null,
          celular: asString(mapped.celular).trim() || null,
          direccion: asString(mapped.direccion).trim() || null,
          ciudad: asString(mapped.ciudad).trim() || null,
          departamento: asString(mapped.departamento).trim() || null,
          segmento,
          empresaId,
          sedeId,
        }
      })
      .filter(Boolean)

    if (dryRun) {
      return NextResponse.json({ success: true, data: { module: moduleParam, totalRows: rows.length, toCreate: data.length, errors, warnings } })
    }

    const result = await prisma.cliente.createMany({
      data: data as never,
      skipDuplicates: true,
    })

    return NextResponse.json({ success: true, data: { module: moduleParam, created: result.count, totalRows: rows.length, errors, warnings } })
  }

  if (moduleParam === 'proveedores') {
    const aliases = {
      nombre: ['nombre', 'proveedor', 'razon_social', 'razon'],
      nit: ['nit', 'documento', 'identificacion'],
      telefono: ['telefono', 'tel'],
      direccion: ['direccion'],
      email: ['email', 'correo'],
      contacto: ['contacto', 'persona_contacto'],
      ciudad: ['ciudad'],
      departamento: ['departamento'],
      observaciones: ['observaciones', 'notas'],
      activo: ['activo', 'estado'],
    } as const

    const data = rows
      .map((r, i) => ({ idx: i + 2, mapped: mapRow(r, aliases) }))
      .map(({ idx, mapped }) => {
        const nombre = asString(mapped.nombre).trim()
        if (!nombre) {
          errors.push({ row: idx, error: 'Falta campo requerido: nombre' })
          return null
        }
        const nit = asString(mapped.nit).trim() || null
        return {
          nombre,
          nit,
          telefono: asString(mapped.telefono).trim() || null,
          direccion: asString(mapped.direccion).trim() || null,
          email: asString(mapped.email).trim() || null,
          contacto: asString(mapped.contacto).trim() || null,
          ciudad: asString(mapped.ciudad).trim() || null,
          departamento: asString(mapped.departamento).trim() || null,
          observaciones: asString(mapped.observaciones).trim() || null,
          activo: parseBoolean(mapped.activo, true),
          empresaId,
        }
      })
      .filter(Boolean)

    if (dryRun) {
      return NextResponse.json({ success: true, data: { module: moduleParam, totalRows: rows.length, toCreate: data.length, errors, warnings } })
    }

    const result = await prisma.proveedor.createMany({
      data: data as never,
      skipDuplicates: true,
    })

    return NextResponse.json({ success: true, data: { module: moduleParam, created: result.count, totalRows: rows.length, errors, warnings } })
  }

  if (moduleParam === 'materiales') {
    const aliases = {
      externalId: [
        // Campo: "Código/ID externo (Caja)"
        'externalid',
        'external_id',
        // Headers típicos en plantillas
        'id',
        'codigo',
        'cod',
        'codigoexterno',
        'codigo_externo',
        'idexterno',
        'id_externo',
        // POS/Caja
        'codigo_caja',
        'id_caja',
        'codigo_id_externo_caja',
        'codigo_id_externo',
        // Variante humana (se normaliza internamente)
        'Código/ID externo (Caja)',
        'Codigo/ID externo (Caja)',
        // Compat
        'operadorid',
        'operador_id',
      ],
      nombre: ['nombre', 'material'],
      tipo: ['tipo', 'tipo_material'],
      tipoProducto: ['tipoproducto', 'tipo_producto', 'tipo_de_producto', 'modalidad', 'clase', 'producto_tipo'],
      categoria: ['categoria'],
      imagenUrl: ['imagenurl', 'imagen_url', 'imagen', 'foto', 'foto_url', 'urlimagen', 'url_imagen', 'image', 'imageurl', 'image_url'],
      ancho: ['ancho'],
      largo: ['largo'],
      espesor: ['espesor'],
      color: ['color'],
      precioM2: ['preciom2', 'precio_m2'],
      precioMetro: ['preciometro', 'precio_metro', 'precio_ml'],
      precioUnidad: ['preciounidad', 'precio_unidad', 'precioventaunidad', 'precio_venta_unidad', 'precioventa_unidad', 'precio_ventaunidad', 'precio_venta_unidad'],
      precioCompra: ['preciocompra', 'precio_compra'],
      stockActual: ['stockactual', 'stock_actual'],
      stockMinimo: ['stockminimo', 'stock_minimo'],
      unidadMedida: ['unidadmedida', 'unidad_medida', 'unidad'],
      proveedor: ['proveedor'],
      observaciones: ['observaciones', 'notas'],
      activo: ['activo', 'estado'],
    } as const

    const pushImportWarning = (() => {
      let count = 0
      const LIMIT = 10
      return (msg: string) => {
        if (count >= LIMIT) return
        warnings.push(msg)
        count += 1
      }
    })()

    const data = rows
      .map((r, i) => ({ idx: i + 2, raw: r, mapped: mapRow(r, aliases) }))
      .map(({ idx, raw, mapped }) => {
        // Si PapaParse detecta más columnas que el header, lo pone en __parsed_extra.
        // Eso suele indicar comas dentro de campos sin comillas, y los valores quedan corridos.
        if (Array.isArray((raw as any).__parsed_extra) && (raw as any).__parsed_extra.length > 0) {
          errors.push({ row: idx, error: 'CSV mal formado: hay comas sin comillas en algún campo. Sube .xlsx o encierra campos con comas entre comillas (")' })
          return null
        }

        const externalIdRaw = asString(mapped.externalId).trim()
        let nombreRaw = asString(mapped.nombre).trim()
        const tipoFieldRaw = asString(mapped.tipo).trim()
        const categoriaRaw = asString(mapped.categoria).trim()

        // Heurística para CSVs legacy donde "Nombre" es un código y "Tipo" trae la descripción del producto.
        // En esos casos movemos: externalId <- Nombre, nombre <- Tipo.
        const nombreLooksLikeId = /^\d+$/.test(nombreRaw)
        const tipoLooksLikeName = tipoFieldRaw.length >= 8 && /[A-Za-zÁÉÍÓÚÑáéíóúñ]/.test(tipoFieldRaw)
        if (!externalIdRaw && nombreLooksLikeId && tipoLooksLikeName) {
          pushImportWarning(`Fila ${idx}: Se interpretó "Nombre" como externalId y "Tipo" como nombre (plantilla CSV diferente).`)
          nombreRaw = tipoFieldRaw
        }

        const nombre = nombreRaw
        if (!nombre) {
          errors.push({ row: idx, error: 'Falta campo requerido: nombre' })
          return null
        }

        const tipoResolved = coerceTipoMaterial(tipoFieldRaw) ?? coerceTipoMaterial(categoriaRaw) ?? TipoMaterial.OTRO
        if (tipoResolved === TipoMaterial.OTRO && asString(mapped.tipo).trim()) {
          pushImportWarning(`Fila ${idx}: Tipo de material no reconocido ("${asString(mapped.tipo).trim()}"). Se usó OTRO.`)
        }

        const unidadMedida = resolveUnidadMedida(mapped.unidadMedida, mapped.tipoProducto)

        return {
          externalId: (externalIdRaw || (nombreLooksLikeId && tipoLooksLikeName ? asString(mapped.nombre).trim() : '') || null) as string | null,
          nombre,
          tipo: tipoResolved,
          categoria: asString(mapped.categoria).trim() || null,
          imagenUrl: asString(mapped.imagenUrl).trim() || null,
          ancho: mapped.ancho === undefined ? null : parseNumber(mapped.ancho, 0) || null,
          largo: mapped.largo === undefined ? null : parseNumber(mapped.largo, 0) || null,
          espesor: mapped.espesor === undefined ? null : parseNumber(mapped.espesor, 0) || null,
          color: asString(mapped.color).trim() || null,
          precioM2: mapped.precioM2 === undefined ? null : parseNumber(mapped.precioM2, 0) || null,
          precioMetro: mapped.precioMetro === undefined ? null : parseNumber(mapped.precioMetro, 0) || null,
          precioUnidad: mapped.precioUnidad === undefined ? null : parseNumber(mapped.precioUnidad, 0) || null,
          precioCompra: mapped.precioCompra === undefined ? null : parseNumber(mapped.precioCompra, 0) || null,
          stockActual: parseNumber(mapped.stockActual, 0),
          stockMinimo: parseNumber(mapped.stockMinimo, 0),
          unidadMedida,
          proveedor: asString(mapped.proveedor).trim() || null,
          observaciones: asString(mapped.observaciones).trim() || null,
          activo: parseBoolean(mapped.activo, true),
          empresaId,
        }
      })
      .filter(Boolean)

    if (dryRun) {
      return NextResponse.json({ success: true, data: { module: moduleParam, totalRows: rows.length, toCreate: data.length, errors, warnings } })
    }

    const rowsToApply = data as Array<{
      externalId: string | null
      nombre: string
      tipo: TipoMaterial
      categoria: string | null
      imagenUrl: string | null
      ancho: number | null
      largo: number | null
      espesor: number | null
      color: string | null
      precioM2: number | null
      precioMetro: number | null
      precioUnidad: number | null
      precioCompra: number | null
      stockActual: number
      stockMinimo: number
      unidadMedida: string
      proveedor: string | null
      observaciones: string | null
      activo: boolean
      empresaId: string
    }>

    const normalizeNameKey = (value: string) => value.trim().toLowerCase().replace(/\s+/g, ' ')

    const existing = await prisma.material.findMany({
      where: { empresaId },
      select: { id: true, nombre: true, externalId: true },
    })

    const byExternalId = new Map<string, string>()
    const byNameKey = new Map<string, Array<{ id: string; externalId: string | null }>>()

    for (const m of existing) {
      const ext = typeof m.externalId === 'string' ? m.externalId.trim() : ''
      if (ext) byExternalId.set(ext, m.id)
      const key = normalizeNameKey(m.nombre)
      const arr = byNameKey.get(key) ?? []
      arr.push({ id: m.id, externalId: m.externalId ?? null })
      byNameKey.set(key, arr)
    }

    let created = 0
    let updated = 0
    let skipped = 0

    const usedImportExternalIds = new Set<string>()

    await prisma.$transaction(async (tx) => {
      for (const row of rowsToApply) {
        const ext = typeof row.externalId === 'string' ? row.externalId.trim() : ''
        const extValue = ext || null
        const nameKey = normalizeNameKey(row.nombre)

        if (ext && usedImportExternalIds.has(ext)) {
          warnings.push(`externalId duplicado en el archivo: ${ext}. Se omitió una fila.`)
          skipped += 1
          continue
        }
        if (ext) usedImportExternalIds.add(ext)

        // Si ya existe por externalId, omitimos (no sobreescribimos precios/stock).
        if (ext && byExternalId.has(ext)) {
          skipped += 1
          continue
        }

        const matchesByName = byNameKey.get(nameKey) ?? []

        // Si existe por nombre y es único, llenamos externalId si está vacío.
        if (matchesByName.length === 1) {
          const match = matchesByName[0]!
          if (extValue && !match.externalId) {
            if (byExternalId.has(ext)) {
              warnings.push(`externalId ya está asignado en BD: ${ext}. Se omitió actualizar \"${row.nombre}\".`)
              skipped += 1
              continue
            }

            await tx.material.update({
              where: { id: match.id },
              data: { externalId: extValue },
              select: { id: true },
            })
            updated += 1
            match.externalId = extValue
            byExternalId.set(ext, match.id)
          } else {
            skipped += 1
          }
          continue
        }

        if (matchesByName.length > 1) {
          warnings.push(`Nombre duplicado en BD: \"${row.nombre}\". Se omitió la fila para evitar asignaciones ambiguas.`)
          skipped += 1
          continue
        }

        const createdMaterial = await tx.material.create({
          data: {
            externalId: extValue,
            nombre: row.nombre,
            tipo: row.tipo,
            categoria: row.categoria,
            imagenUrl: row.imagenUrl,
            ancho: row.ancho,
            largo: row.largo,
            espesor: row.espesor,
            color: row.color,
            precioM2: row.precioM2,
            precioMetro: row.precioMetro,
            precioUnidad: row.precioUnidad,
            precioCompra: row.precioCompra,
            stockActual: row.stockActual,
            stockMinimo: row.stockMinimo,
            unidadMedida: row.unidadMedida,
            proveedor: row.proveedor,
            observaciones: row.observaciones,
            activo: row.activo,
            empresaId: row.empresaId,
          },
          select: { id: true, nombre: true, externalId: true },
        })

        created += 1
        if (createdMaterial.externalId) byExternalId.set(createdMaterial.externalId, createdMaterial.id)
        const arr = byNameKey.get(nameKey) ?? []
        arr.push({ id: createdMaterial.id, externalId: createdMaterial.externalId ?? null })
        byNameKey.set(nameKey, arr)
      }
    })

    return NextResponse.json({
      success: true,
      data: {
        module: moduleParam,
        created,
        updated,
        skipped,
        totalRows: rows.length,
        errors,
        warnings,
      },
    })
  }

  if (moduleParam === 'compras') {
    const aliases = {
      fechaCompra: ['fecha', 'fecha_compra', 'fechacompra'],
      proveedorNombre: ['proveedor', 'proveedornombre', 'proveedor_nombre'],
      numeroFactura: ['numero_factura', 'factura', 'nrofactura', 'numeroFactura'],
      subtotalSinIva: ['subtotal', 'subtotal_sin_iva', 'subtotalsiniva'],
      iva: ['iva', 'impuesto', 'tax'],
      total: ['total', 'valor_total'],
      sede: ['sede'],
      observaciones: ['observaciones', 'notas'],
    } as const

    type CompraRow = {
      fechaCompra: Date
      proveedorNombre: string
      numeroFactura: string | null
      subtotalSinIva: number
      iva: number
      descuentoTotal: number
      subtotalConIva: number
      total: number
      sede: string | null
      observaciones: string | null
    }

    const data: CompraRow[] = rows
      .map((r, i) => ({ idx: i + 2, mapped: mapRow(r, aliases) }))
      .map(({ idx, mapped }) => {
        const proveedorNombre = asString(mapped.proveedorNombre).trim()
        if (!proveedorNombre) {
          errors.push({ row: idx, error: 'Falta campo requerido: proveedorNombre' })
          return null
        }

        const subtotalSinIva = parseNumber(mapped.subtotalSinIva, 0)
        const iva = parseNumber(mapped.iva, 0)
        const total = parseNumber(mapped.total, subtotalSinIva + iva)

        const fechaRaw = asString(mapped.fechaCompra).trim()
        const fechaCompra = fechaRaw ? new Date(fechaRaw) : new Date()

        return {
          fechaCompra,
          proveedorNombre,
          numeroFactura: asString(mapped.numeroFactura).trim() || null,
          subtotalSinIva,
          iva,
          descuentoTotal: 0,
          subtotalConIva: subtotalSinIva + iva,
          total,
          sede: asString(mapped.sede).trim() || null,
          observaciones: asString(mapped.observaciones).trim() || null,
        }
      })
      .filter((x): x is CompraRow => x !== null)

    if (dryRun) {
      return NextResponse.json({ success: true, data: { module: moduleParam, totalRows: rows.length, toCreate: data.length, errors, warnings } })
    }

    let created = 0
    for (const row of data) {
      const compra = await prisma.compra.create({
        data: {
          fechaCompra: row.fechaCompra,
          proveedorNombre: row.proveedorNombre,
          numeroFactura: row.numeroFactura,
          subtotalSinIva: row.subtotalSinIva,
          iva: row.iva,
          descuentoTotal: row.descuentoTotal,
          subtotalConIva: row.subtotalConIva,
          total: row.total,
          sede: row.sede,
          observaciones: row.observaciones,
          autorizado: false,
          userId,
          empresaId,
          items: {
            create: [
              {
                descripcion: (row.numeroFactura ? `Factura ${row.numeroFactura}` : 'Compra importada') as string,
                cantidad: 1,
                precioUnitario: (row.total as number) || 0,
                subtotalSinIva: (row.subtotalSinIva as number) || 0,
                iva: (row.iva as number) || 0,
                total: (row.total as number) || 0,
                orden: 0,
              },
            ],
          },
        },
        select: { id: true },
      })
      if (compra?.id) created += 1
    }

    return NextResponse.json({ success: true, data: { module: moduleParam, created, totalRows: rows.length, errors, warnings } })
  }

  // ordenes
  {
    const aliases = {
      fecha: ['fecha', 'fecha_orden'],
      clienteNombre: ['cliente', 'cliente_nombre', 'nombre_cliente'],
      clienteDocumento: ['cliente_documento', 'documento', 'nit', 'cc'],
      subtotal: ['subtotal'],
      iva: ['iva'],
      total: ['total'],
      observaciones: ['observaciones', 'notas'],
    } as const

    const data = rows
      .map((r, i) => ({ idx: i + 2, mapped: mapRow(r, aliases) }))
      .map(({ idx, mapped }) => {
        const clienteNombre = asString(mapped.clienteNombre).trim()
        const clienteDocumento = asString(mapped.clienteDocumento).trim()
        if (!clienteNombre || !clienteDocumento) {
          errors.push({ row: idx, error: 'Faltan campos requeridos: clienteNombre, clienteDocumento' })
          return null
        }

        const subtotal = parseNumber(mapped.subtotal, 0)
        const iva = parseNumber(mapped.iva, 0)
        const total = parseNumber(mapped.total, subtotal + iva)

        const fechaRaw = asString(mapped.fecha).trim()
        const fecha = fechaRaw ? new Date(fechaRaw) : new Date()

        return {
          fecha,
          clienteNombre,
          clienteDocumento,
          subtotal,
          iva,
          total,
          observaciones: asString(mapped.observaciones).trim() || null,
        }
      })
      .filter(Boolean) as Array<{
      fecha: Date
      clienteNombre: string
      clienteDocumento: string
      subtotal: number
      iva: number
      total: number
      observaciones: string | null
    }>

    if (dryRun) {
      return NextResponse.json({ success: true, data: { module: moduleParam, totalRows: rows.length, toCreate: data.length, errors, warnings } })
    }

    const empresaIdForUser = empresaId
    let created = 0
    for (const row of data) {
      const numero = await prisma.$transaction(async (tx) => {
        const last = await tx.ordenTrabajo.findFirst({ orderBy: { createdAt: 'desc' }, select: { numero: true } })
        let seq = 1
        if (last?.numero) {
          const parts = last.numero.split('-')
          const maybe = parts[1] ? Number.parseInt(parts[1], 10) : NaN
          if (Number.isFinite(maybe)) seq = maybe + 1
        }
        const next = `ORD-${String(seq).padStart(5, '0')}`

        const cliente = await tx.cliente.upsert({
          where: { documento: row.clienteDocumento },
          create: {
            nombre: row.clienteNombre,
            tipoDocumento: 'NIT',
            documento: row.clienteDocumento,
            empresaId: empresaIdForUser,
          },
          update: { nombre: row.clienteNombre },
          select: { id: true },
        })

        await tx.ordenTrabajo.create({
          data: {
            numero: next,
            fecha: row.fecha,
            clienteId: cliente.id,
            vendedorId: userId,
            subtotal: row.subtotal,
            descuento: 0,
            iva: row.iva,
            total: row.total,
            estado: 'PENDIENTE',
            observaciones: row.observaciones,
          },
          select: { id: true },
        })

        return next
      })
      if (numero) created += 1
    }

    return NextResponse.json({ success: true, data: { module: moduleParam, created, totalRows: rows.length, errors, warnings } })
  }

  if (moduleParam === 'leads') {
    const aliases = {
      nombre: ['nombre', 'name', 'nombre_completo', 'full_name'],
      empresaNombre: ['empresanombre', 'empresa_nombre', 'empresa', 'company'],
      email: ['email', 'correo', 'correo_electronico'],
      telefono: ['telefono', 'tel', 'phone'],
      celular: ['celular', 'movil', 'mobile'],
      ciudad: ['ciudad', 'city'],
      serviceInterest: ['serviceinterest', 'servicio_interes', 'servicio', 'service'],
      source: ['source', 'fuente', 'origen'],
      notes: ['notes', 'notas', 'observaciones', 'mensaje', 'message'],
    } as const

    const LEAD_SOURCES: CrmLeadSource[] = ['WEB', 'REFERIDO', 'WHATSAPP', 'LLAMADA', 'IMPORT', 'OTRO', 'GOOGLE_ADS', 'META_ADS', 'LANDING_PAGE', 'API', 'EVENTO', 'ORGANICO']

    const data = rows
      .map((r, i) => ({ idx: i + 2, mapped: mapRow(r, aliases) }))
      .map(({ idx, mapped }) => {
        const nombre = asString(mapped.nombre).trim()
        const email = asString(mapped.email).trim().toLowerCase()
        const telefono = asString(mapped.telefono).trim()
        const celular = asString(mapped.celular).trim()
        if (!nombre && !email && !telefono && !celular) {
          errors.push({ row: idx, error: 'Se requiere nombre, email o teléfono' })
          return null
        }
        const sourceRaw = normalizeEnumKey(asString(mapped.source)) as CrmLeadSource
        const source = LEAD_SOURCES.includes(sourceRaw) ? sourceRaw : 'IMPORT'
        return {
          nombre: nombre || email || telefono || celular || 'Lead importado',
          empresaNombre: asString(mapped.empresaNombre).trim() || null,
          email: email || null,
          phone: telefono || celular || null,
          ciudad: asString(mapped.ciudad).trim() || null,
          serviceInterest: asString(mapped.serviceInterest).trim() || null,
          notes: asString(mapped.notes).trim() || null,
          source,
        }
      })
      .filter((x): x is NonNullable<typeof x> => x !== null)

    if (dryRun) {
      return NextResponse.json({ success: true, data: { module: moduleParam, totalRows: rows.length, toCreate: data.length, errors, warnings } })
    }

    let created = 0
    const eventAt = new Date()
    for (const row of data) {
      await prisma.$transaction(async (tx) => {
        await ensureLeadCaptureIdentity({
          client: tx,
          empresaId,
          sedeId,
          createdById: userId,
          nombre: row.nombre,
          empresaNombre: row.empresaNombre,
          email: row.email,
          phone: row.phone,
          ciudad: row.ciudad,
          notes: row.notes,
          source: row.source,
          origin: { sourceKey: 'IMPORT', sourceLabel: 'Importación', serviceInterest: row.serviceInterest },
          eventAt,
        })
      })
      created += 1
    }

    return NextResponse.json({ success: true, data: { module: moduleParam, created, totalRows: rows.length, errors, warnings } })
  }
}

export async function GET(_req: NextRequest, context: RouteContext) {
  const { module } = await context.params
  return NextResponse.json({
    success: true,
    data: {
      module,
      supported: ['clientes', 'proveedores', 'materiales', 'compras', 'ordenes', 'leads'],
      formats: ['csv', 'xlsx'],
    },
  })
}
