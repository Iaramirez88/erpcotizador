'use client'

import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'

type ImportModule = 'clientes' | 'proveedores' | 'materiales' | 'compras' | 'ordenes' | 'leads'

type ImportResult = {
  module: string
  totalRows: number
  created?: number
  toCreate?: number
  warnings?: string[]
  errors?: Array<{ row: number; error: string }>
}

const MODULE_NOTES: Partial<Record<ImportModule, string>> = {
  materiales: 'Para “Código/ID externo (Caja)” puedes usar una columna llamada externalId o ID. Si el producto ya existe (mismo nombre), la importación llena el externalId sin duplicar.',
}

const MODULE_DISPLAY_NAMES: Partial<Record<ImportModule, string>> = {
  materiales: 'productos',
}

const TEMPLATE_HEADERS: Record<ImportModule, string[]> = {
  clientes: ['nombre', 'tipoDocumento', 'documento', 'email', 'telefono', 'celular', 'direccion', 'ciudad', 'departamento', 'segmento'],
  proveedores: ['nombre', 'nit', 'telefono', 'direccion', 'email', 'contacto', 'ciudad', 'departamento', 'observaciones', 'activo'],
  materiales: [
    'externalId',
    'nombre',
    'tipo',
    'categoria',
    'unidadMedida',
    'precioM2',
    'precioMetro',
    'precioUnidad',
    'precioCompra',
    'stockActual',
    'stockMinimo',
    'proveedor',
    'imagenUrl',
    'ancho',
    'largo',
    'espesor',
    'color',
    'observaciones',
    'activo',
  ],
  compras: ['fechaCompra', 'proveedorNombre', 'numeroFactura', 'subtotalSinIva', 'iva', 'total', 'sede', 'observaciones'],
  ordenes: ['fecha', 'clienteNombre', 'clienteDocumento', 'subtotal', 'iva', 'total', 'observaciones'],
  leads: ['nombre', 'empresaNombre', 'email', 'telefono', 'celular', 'ciudad', 'serviceInterest', 'source', 'notes'],
}

function downloadCsvTemplate(module: ImportModule) {
  const headers = TEMPLATE_HEADERS[module]
  const csv = `${headers.join(',')}\n`
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = `plantilla-${MODULE_DISPLAY_NAMES[module] ?? module}.csv`
  document.body.appendChild(a)
  a.click()
  a.remove()
  URL.revokeObjectURL(url)
}

export function ImportDialog({
  module,
  title,
  onSuccess,
  trigger,
  open: openProp,
  onOpenChange,
}: {
  module: ImportModule
  title?: string
  onSuccess?: (result: ImportResult) => void | Promise<void>
  trigger?: ReactNode
  /** Permite abrir/cerrar el diálogo de forma controlada (sin botón disparador). */
  open?: boolean
  onOpenChange?: (open: boolean) => void
}) {
  const [internalOpen, setInternalOpen] = useState(false)
  const isControlled = openProp !== undefined
  const open = isControlled ? Boolean(openProp) : internalOpen
  const setOpen = useCallback((next: boolean) => {
    if (!isControlled) setInternalOpen(next)
    onOpenChange?.(next)
  }, [isControlled, onOpenChange])
  const [file, setFile] = useState<File | null>(null)
  const [loading, setLoading] = useState(false)
  const [result, setResult] = useState<ImportResult | null>(null)
  const [dryRun, setDryRun] = useState(false)

  const inputRef = useRef<HTMLInputElement | null>(null)
  const autoCloseTimerRef = useRef<number | null>(null)

  const headers = useMemo(() => TEMPLATE_HEADERS[module], [module])
  const note = MODULE_NOTES[module]
  const moduleDisplayName = MODULE_DISPLAY_NAMES[module] ?? module

  const createdCount = typeof result?.created === 'number' ? result.created : null
  const didCreateRows = !dryRun && createdCount !== null && createdCount > 0

  const clearAutoCloseTimer = useCallback(() => {
    if (autoCloseTimerRef.current) {
      window.clearTimeout(autoCloseTimerRef.current)
      autoCloseTimerRef.current = null
    }
  }, [])

  const resetDialog = useCallback(() => {
    clearAutoCloseTimer()
    setFile(null)
    setResult(null)
    setDryRun(false)
    if (inputRef.current) inputRef.current.value = ''
  }, [clearAutoCloseTimer])

  useEffect(() => {
    if (!open) {
      clearAutoCloseTimer()
      return
    }

    if (!didCreateRows) return

    clearAutoCloseTimer()
    autoCloseTimerRef.current = window.setTimeout(() => {
      setOpen(false)
      resetDialog()
    }, 3000)

    return () => {
      clearAutoCloseTimer()
    }
  }, [clearAutoCloseTimer, didCreateRows, open, resetDialog, setOpen])

  async function runImport() {
    if (!file) return
    setLoading(true)
    setResult(null)
    clearAutoCloseTimer()
    try {
      const form = new FormData()
      form.append('file', file)
      if (dryRun) form.append('dryRun', 'true')

      const res = await fetch(`/api/import/${module}`, { method: 'POST', body: form })
      const json = await res.json().catch(() => null)
      if (!res.ok || !json?.success) {
        alert(json?.error || 'No se pudo importar')
        setResult(json?.data ?? null)
        return
      }
      const nextResult = json.data as ImportResult
      setResult(nextResult)
      if (!dryRun) {
        await onSuccess?.(nextResult)
      }
    } finally {
      setLoading(false)
    }
  }

  return (
    <>
      {trigger ? (
        <span className="inline-flex" onClick={() => setOpen(true)}>{trigger}</span>
      ) : isControlled ? null : (
        <Button type="button" variant="outline" onClick={() => setOpen(true)}>
          Importar (CSV/Excel)
        </Button>
      )}

      <Dialog
        open={open}
        onOpenChange={(next) => {
          setOpen(next)
          if (!next) resetDialog()
        }}
      >
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>{title ?? `Importar ${moduleDisplayName}`}</DialogTitle>
            <DialogDescription>
              Sube un archivo <span className="font-mono">.csv</span> o <span className="font-mono">.xlsx</span>. Puedes descargar una plantilla.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="text-sm text-muted-foreground">
                Columnas sugeridas: <span className="font-mono">{headers.join(', ')}</span>
                {note ? <div className="mt-1 text-xs">Nota: {note}</div> : null}
              </div>
              <Button type="button" variant="outline" size="sm" onClick={() => downloadCsvTemplate(module)}>
                Descargar plantilla CSV
              </Button>
            </div>

            <div className="space-y-2">
              <Label>Archivo</Label>
              <Input
                ref={inputRef}
                type="file"
                accept=".csv,.xlsx,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
                onChange={(e) => {
                  const f = e.target.files?.[0] ?? null
                  setFile(f)
                }}
              />
              <div className="flex items-center gap-2">
                <input
                  id={`dryrun-${module}`}
                  type="checkbox"
                  checked={dryRun}
                  onChange={(e) => setDryRun(e.target.checked)}
                />
                <Label htmlFor={`dryrun-${module}`}>Dry-run (no guarda, solo valida)</Label>
              </div>
            </div>

            {result ? (
              <div className="rounded-md border p-3 space-y-2">
                {didCreateRows ? (
                  <div className="text-sm">
                    <span className="font-medium">✓ Importación completada.</span> Se crearon {createdCount} fila(s). Cerrando en 3 segundos…
                  </div>
                ) : null}
                <div className="text-sm">
                  <span className="font-medium">Filas detectadas:</span> {result.totalRows}
                  {typeof result.created === 'number' ? (
                    <> · <span className="font-medium">Creadas:</span> {result.created}</>
                  ) : null}
                  {typeof result.toCreate === 'number' ? (
                    <> · <span className="font-medium">Válidas:</span> {result.toCreate}</>
                  ) : null}
                </div>

                {result.warnings?.length ? (
                  <div className="text-xs text-amber-700">
                    <div className="font-medium">Advertencias</div>
                    <ul className="list-disc pl-5">
                      {result.warnings.slice(0, 5).map((w, idx) => (
                        <li key={idx}>{w}</li>
                      ))}
                    </ul>
                  </div>
                ) : null}

                {result.errors?.length ? (
                  <div className="text-xs text-red-700">
                    <div className="font-medium">Errores (primeros 10)</div>
                    <ul className="list-disc pl-5">
                      {result.errors.slice(0, 10).map((e, idx) => (
                        <li key={idx}>
                          Fila {e.row}: {e.error}
                        </li>
                      ))}
                    </ul>
                  </div>
                ) : null}
              </div>
            ) : null}
          </div>

          <DialogFooter className="flex items-center justify-between">
            <Button
              type="button"
              variant="outline"
              onClick={() => {
                resetDialog()
              }}
              disabled={loading}
            >
              {didCreateRows ? 'Importar más' : 'Limpiar'}
            </Button>
            <div className="flex items-center gap-2">
              <Button type="button" variant="outline" onClick={() => setOpen(false)} disabled={loading}>
                Cerrar
              </Button>
              {!didCreateRows ? (
                <Button type="button" onClick={() => void runImport()} disabled={!file || loading}>
                  {loading ? 'Importando…' : dryRun ? 'Validar' : 'Importar'}
                </Button>
              ) : null}
            </div>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  )
}
