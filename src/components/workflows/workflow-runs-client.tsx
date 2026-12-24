"use client"

import { useCallback, useEffect, useState } from 'react'
import { ChevronDown, ChevronRight, RefreshCw } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { RUN_STATUS_BADGE, STEP_STATUS_BADGE } from '@/lib/workflows/catalog-ui'

type WorkflowRunItem = {
  id: string
  status: string
  triggerKind: string
  triggerMethod?: string | null
  startedAt: string
  finishedAt: string | null
  errorMessage: string | null
  _count: { steps: number }
}

type WorkflowRunStepItem = {
  id: string
  nodeId: string
  nodeKind: string
  status: string
  durationMs: number
  errorMessage: string | null
  inputJson: unknown
  outputJson: unknown
  startedAt: string
}

type WorkflowRunDetail = WorkflowRunItem & {
  triggerPayloadJson: unknown
  outputJson: unknown
  steps: WorkflowRunStepItem[]
  workflow: { name: string }
}

type JsonResponse<T> = {
  success?: boolean
  data?: T
  error?: string
  pagination?: { page: number; limit: number; total: number; totalPages: number }
}

const PAGE_SIZE = 20

function formatDate(value: string) {
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return 'Sin fecha'
  return new Intl.DateTimeFormat('es-CO', { dateStyle: 'medium', timeStyle: 'short' }).format(date)
}

/** Convierte el valor de un input date local a ISO (inicio o fin del día). */
function dateBoundary(value: string, endOfDay: boolean): string | null {
  if (!value) return null
  const date = new Date(`${value}T${endOfDay ? '23:59:59.999' : '00:00:00.000'}`)
  return Number.isNaN(date.getTime()) ? null : date.toISOString()
}

function formatJson(value: unknown) {
  try {
    return JSON.stringify(value ?? null, null, 2)
  } catch {
    return String(value ?? '')
  }
}

export function WorkflowRunsClient({ workflowId }: { workflowId: string }) {
  const [runs, setRuns] = useState<WorkflowRunItem[]>([])
  const [loading, setLoading] = useState(true)
  const [detail, setDetail] = useState<WorkflowRunDetail | null>(null)
  const [detailLoading, setDetailLoading] = useState(false)
  const [feedback, setFeedback] = useState<string | null>(null)
  const [statusFilter, setStatusFilter] = useState<string>('ALL')
  const [fromDate, setFromDate] = useState('')
  const [toDate, setToDate] = useState('')
  const [page, setPage] = useState(1)
  const [totalPages, setTotalPages] = useState(1)
  const [total, setTotal] = useState(0)
  const [cancelingId, setCancelingId] = useState<string | null>(null)

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const params = new URLSearchParams({ page: String(page), limit: String(PAGE_SIZE) })
      if (statusFilter !== 'ALL') params.set('status', statusFilter)
      const from = dateBoundary(fromDate, false)
      const to = dateBoundary(toDate, true)
      if (from) params.set('from', from)
      if (to) params.set('to', to)
      const response = await fetch(`/api/workflows/${workflowId}/runs?${params.toString()}`, { cache: 'no-store' })
      const json = (await response.json().catch(() => ({}))) as JsonResponse<WorkflowRunItem[]>
      if (!json.success || !json.data) {
        setFeedback(json.error || 'No se pudieron cargar las ejecuciones.')
        return
      }
      setRuns(json.data)
      if (json.pagination) {
        setTotalPages(json.pagination.totalPages)
        setTotal(json.pagination.total)
      }
      setFeedback(null)
    } finally {
      setLoading(false)
    }
  }, [workflowId, page, statusFilter, fromDate, toDate])

  useEffect(() => {
    void load()
  }, [load])

  async function toggleDetail(runId: string) {
    if (detail?.id === runId) {
      setDetail(null)
      return
    }
    setDetailLoading(true)
    try {
      const response = await fetch(`/api/workflows/runs/${runId}`, { cache: 'no-store' })
      const json = (await response.json().catch(() => ({}))) as JsonResponse<WorkflowRunDetail>
      setDetail(json.data ?? null)
    } finally {
      setDetailLoading(false)
    }
  }

  async function cancelRun(runId: string) {
    setCancelingId(runId)
    setFeedback(null)
    try {
      const response = await fetch(`/api/workflows/runs/${runId}/cancel`, { method: 'POST' })
      const json = (await response.json().catch(() => ({}))) as JsonResponse<{ canceled?: boolean }>
      if (!json.success) {
        setFeedback(json.error || 'No se pudo cancelar la ejecución.')
        return
      }
      setFeedback(json.data?.canceled ? 'Ejecución cancelada.' : 'La ejecución ya había terminado.')
      await load()
    } finally {
      setCancelingId(null)
    }
  }

  return (
    <div className="rounded-[28px] border border-slate-200 bg-white p-5 shadow-[0_18px_48px_-36px_rgba(15,23,42,0.35)]">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-slate-500">Historial</p>
          <h2 className="mt-1 text-xl font-semibold text-slate-950">Ejecuciones</h2>
          <p className="mt-1 text-xs text-slate-500">{total} ejecución(es) registradas</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Select
            value={statusFilter}
            onValueChange={(value) => {
              setStatusFilter(value)
              setPage(1)
            }}
          >
            <SelectTrigger className="h-9 w-40 rounded-xl bg-white text-xs">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="ALL">Todos los estados</SelectItem>
              <SelectItem value="RUNNING">En curso</SelectItem>
              <SelectItem value="WAITING">En espera</SelectItem>
              <SelectItem value="SUCCEEDED">Completadas</SelectItem>
              <SelectItem value="FAILED">Fallidas</SelectItem>
              <SelectItem value="CANCELED">Canceladas</SelectItem>
            </SelectContent>
          </Select>
          <label className="flex items-center gap-1 text-[11px] text-slate-500">
            Desde
            <input
              type="date"
              value={fromDate}
              onChange={(event) => {
                setFromDate(event.target.value)
                setPage(1)
              }}
              className="h-9 rounded-xl border border-slate-200 bg-white px-2 text-xs text-slate-700"
              aria-label="Fecha desde"
            />
          </label>
          <label className="flex items-center gap-1 text-[11px] text-slate-500">
            Hasta
            <input
              type="date"
              value={toDate}
              onChange={(event) => {
                setToDate(event.target.value)
                setPage(1)
              }}
              className="h-9 rounded-xl border border-slate-200 bg-white px-2 text-xs text-slate-700"
              aria-label="Fecha hasta"
            />
          </label>
          <Button variant="outline" className="h-9 rounded-xl" onClick={() => void load()} disabled={loading}>
            <RefreshCw className="mr-2 h-4 w-4" />Recargar
          </Button>
        </div>
      </div>

      {feedback ? <p className="mt-3 rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-700">{feedback}</p> : null}

      {loading ? (
        <p className="mt-4 text-sm text-slate-500">Cargando ejecuciones…</p>
      ) : runs.length === 0 ? (
        <div className="mt-4 rounded-2xl border border-dashed border-slate-200 p-6 text-center text-sm text-slate-500">
          No hay ejecuciones con los filtros seleccionados.
        </div>
      ) : (
        <div className="mt-4 space-y-2">
          {runs.map((run) => {
            const expanded = detail?.id === run.id
            return (
              <div key={run.id} className="overflow-hidden rounded-2xl border border-slate-200">
                <button
                  type="button"
                  className="flex w-full flex-wrap items-center justify-between gap-2 px-4 py-3 text-left hover:bg-slate-50"
                  onClick={() => void toggleDetail(run.id)}
                >
                  <div className="flex flex-wrap items-center gap-2">
                    <span className={`rounded-full px-2.5 py-1 text-[11px] font-semibold uppercase tracking-[0.08em] ${RUN_STATUS_BADGE[run.status] ?? 'bg-slate-100 text-slate-700'}`}>{run.status}</span>
                    <span className="text-sm font-medium text-slate-700">
                      {run.triggerKind}
                      {run.triggerMethod ? ` · ${run.triggerMethod}` : ''}
                    </span>
                    <span className="text-xs text-slate-500">{formatDate(run.startedAt)}</span>
                    <span className="text-xs text-slate-500">· {run._count.steps} pasos</span>
                  </div>
                  {expanded ? <ChevronDown className="h-4 w-4 text-slate-400" /> : <ChevronRight className="h-4 w-4 text-slate-400" />}
                </button>

                {expanded ? (
                  <div className="border-t border-slate-100 px-4 py-3">
                    {detailLoading ? (
                      <p className="text-sm text-slate-500">Cargando detalle…</p>
                    ) : detail ? (
                      <div className="space-y-3">
                        {detail.errorMessage ? (
                          <p className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">{detail.errorMessage}</p>
                        ) : null}
                        {['WAITING', 'RUNNING'].includes(run.status) ? (
                          <Button
                            variant="outline"
                            className="h-8 rounded-lg text-xs text-rose-700 hover:text-rose-700"
                            onClick={() => void cancelRun(run.id)}
                            disabled={cancelingId === run.id}
                          >
                            {cancelingId === run.id ? 'Cancelando…' : 'Cancelar ejecución'}
                          </Button>
                        ) : null}
                        <details className="rounded-xl border border-slate-200 bg-slate-50/60 px-3 py-2">
                          <summary className="cursor-pointer text-xs font-semibold text-slate-600">Payload recibido</summary>
                          <pre className="mt-2 overflow-auto whitespace-pre-wrap font-mono text-[11px] text-slate-700">{formatJson(detail.triggerPayloadJson)}</pre>
                        </details>
                        <div className="space-y-2">
                          {detail.steps.map((step, index) => (
                            <div key={step.id} className="rounded-xl border border-slate-200 px-3 py-2">
                              <div className="flex flex-wrap items-center justify-between gap-2">
                                <span className="text-sm font-semibold text-slate-800">{index + 1}. {step.nodeKind}</span>
                                <span className={`rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase ${STEP_STATUS_BADGE[step.status] ?? 'bg-slate-100 text-slate-600'}`}>{step.status}</span>
                              </div>
                              <p className="mt-1 text-xs text-slate-500">{step.durationMs} ms</p>
                              {step.errorMessage ? <p className="mt-1 text-xs text-rose-600">{step.errorMessage}</p> : null}
                              <details className="mt-2">
                                <summary className="cursor-pointer text-xs text-slate-500">Entrada / Salida</summary>
                                <pre className="mt-2 overflow-auto whitespace-pre-wrap font-mono text-[11px] text-slate-700">{formatJson({ input: step.inputJson, output: step.outputJson })}</pre>
                              </details>
                            </div>
                          ))}
                        </div>
                        <details className="rounded-xl border border-slate-200 bg-slate-50/60 px-3 py-2">
                          <summary className="cursor-pointer text-xs font-semibold text-slate-600">Resultado final</summary>
                          <pre className="mt-2 overflow-auto whitespace-pre-wrap font-mono text-[11px] text-slate-700">{formatJson(detail.outputJson)}</pre>
                        </details>
                      </div>
                    ) : null}
                  </div>
                ) : null}
              </div>
            )
          })}
        </div>
      )}

      {totalPages > 1 ? (
        <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3 text-xs text-slate-500">
          <span>
            Página {page} de {totalPages} · {total} ejecuciones
          </span>
          <div className="flex gap-2">
            <Button
              variant="outline"
              className="h-8 rounded-lg text-xs"
              onClick={() => setPage((current) => Math.max(1, current - 1))}
              disabled={page <= 1 || loading}
            >
              Anterior
            </Button>
            <Button
              variant="outline"
              className="h-8 rounded-lg text-xs"
              onClick={() => setPage((current) => Math.min(totalPages, current + 1))}
              disabled={page >= totalPages || loading}
            >
              Siguiente
            </Button>
          </div>
        </div>
      ) : null}
    </div>
  )
}
