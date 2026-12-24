"use client"

import { useCallback, useEffect, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { ArrowRight, LayoutTemplate, ListTree, Plus, Trash2, Workflow as WorkflowIcon } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { cn } from '@/lib/utils'
import { WORKFLOW_TEMPLATES, type WorkflowTemplate } from '@/lib/workflow-templates'
import { WORKFLOW_STATUS_LABELS } from '@/components/workflows/workflow-node-catalog'
import type { WorkflowDefinition, WorkflowTriggerConfig } from '@/lib/workflows'

type WorkflowItem = {
  id: string
  name: string
  description: string | null
  status: string
  webhookToken: string
  webhookTestToken?: string | null
  trigger: WorkflowTriggerConfig
  definition: WorkflowDefinition
  _count: { runs: number }
}

type JsonResponse<T> = { success?: boolean; data?: T; error?: string; code?: string; path?: string }

const TRIGGER_LABELS: Record<string, string> = {
  WEBHOOK: 'Webhook',
  CRON: 'Programado',
  MANUAL: 'Manual',
  EVENT: 'Evento',
}

/**
 * Listado y creación de workflows (F8: lienzo unificado).
 *
 * La edición vive en una sola implementación: `/dashboard/crm/workflows/[id]`
 * (lienzo, nodos, disparador, versiones, depuración e historial).
 */
export function WorkflowsCanvasClient() {
  const router = useRouter()
  const [workflows, setWorkflows] = useState<WorkflowItem[]>([])
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [feedback, setFeedback] = useState<string | null>(null)
  const [newName, setNewName] = useState('')

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const response = await fetch('/api/workflows', { cache: 'no-store' })
      const json = (await response.json().catch(() => ({}))) as JsonResponse<WorkflowItem[]>
      if (!json.success || !Array.isArray(json.data)) {
        setFeedback(json.error || 'No se pudieron cargar los workflows.')
        return
      }
      setWorkflows(json.data)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    void load()
  }, [load])

  function describeError(json: JsonResponse<unknown>) {
    const base = json.error || 'No se pudo completar la operación.'
    const detail = [json.code, json.path].filter(Boolean).join(' · ')
    return detail ? `${base} (${detail})` : base
  }

  async function handleCreate() {
    const trimmed = newName.trim()
    if (!trimmed) {
      setFeedback('Escribe un nombre para el nuevo workflow.')
      return
    }
    setBusy(true)
    setFeedback(null)
    try {
      const response = await fetch('/api/workflows', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: trimmed }),
      })
      const json = (await response.json().catch(() => ({}))) as JsonResponse<WorkflowItem>
      if (!json.success || !json.data) {
        setFeedback(describeError(json))
        return
      }
      setNewName('')
      router.push(`/dashboard/crm/workflows/${json.data.id}`)
    } finally {
      setBusy(false)
    }
  }

  async function handleCreateFromTemplate(template: WorkflowTemplate) {
    setBusy(true)
    setFeedback(null)
    try {
      const response = await fetch('/api/workflows', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: template.name,
          description: template.description,
          triggerJson: template.trigger,
          definitionJson: template.definition,
        }),
      })
      const json = (await response.json().catch(() => ({}))) as JsonResponse<WorkflowItem>
      if (!json.success || !json.data) {
        setFeedback(describeError(json))
        return
      }
      router.push(`/dashboard/crm/workflows/${json.data.id}`)
    } finally {
      setBusy(false)
    }
  }

  async function handleDelete(item: WorkflowItem) {
    if (!window.confirm(`¿Eliminar el workflow "${item.name || 'sin nombre'}"? Esta acción no se puede deshacer.`)) return
    setBusy(true)
    setFeedback(null)
    try {
      const response = await fetch(`/api/workflows/${item.id}`, { method: 'DELETE' })
      const json = (await response.json().catch(() => ({}))) as JsonResponse<unknown>
      if (!json.success) {
        setFeedback(describeError(json))
        return
      }
      setFeedback('Workflow eliminado.')
      await load()
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="space-y-5">
      <div className="rounded-[28px] border border-slate-200 bg-white p-5 shadow-[0_18px_48px_-36px_rgba(15,23,42,0.35)]">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-slate-900 px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.08em] text-white">
              <WorkflowIcon className="h-3.5 w-3.5" /> Workflows
            </span>
            <h1 className="mt-3 text-2xl font-semibold text-slate-950">Automatizaciones</h1>
            <p className="mt-1 max-w-2xl text-sm text-slate-600">
              Crea un workflow o elige una plantilla. El lienzo, el disparador, las versiones y el
              historial de ejecuciones se editan en una sola pantalla.
            </p>
          </div>
          <div className="flex w-full max-w-md gap-2">
            <Input
              value={newName}
              onChange={(event) => setNewName(event.target.value)}
              placeholder="Nombre del nuevo workflow"
              className="h-10 text-sm"
            />
            <Button className="h-10 rounded-xl" onClick={() => void handleCreate()} disabled={busy}>
              <Plus className="mr-1.5 h-4 w-4" /> Crear
            </Button>
          </div>
        </div>
        {feedback ? (
          <p className="mt-3 rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-700">{feedback}</p>
        ) : null}
      </div>

      <div className="grid gap-5 lg:grid-cols-2">
        <section className="rounded-[28px] border border-emerald-200 bg-emerald-50/40 p-5">
          <p className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.14em] text-emerald-700">
            <LayoutTemplate className="h-3.5 w-3.5" /> Plantillas de ejemplo
          </p>
          <div className="mt-3 space-y-2">
            {WORKFLOW_TEMPLATES.map((template) => (
              <button
                key={template.id}
                type="button"
                onClick={() => void handleCreateFromTemplate(template)}
                disabled={busy}
                className="w-full rounded-2xl border border-emerald-200 bg-white p-3 text-left transition hover:border-emerald-300 hover:shadow-sm disabled:opacity-60"
              >
                <p className="text-sm font-semibold text-slate-900">{template.name}</p>
                <p className="mt-1 line-clamp-2 text-xs leading-5 text-slate-500">{template.description}</p>
              </button>
            ))}
          </div>
        </section>

        <section className="rounded-[28px] border border-slate-200 bg-white p-5 shadow-[0_18px_48px_-36px_rgba(15,23,42,0.35)]">
          <p className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.14em] text-slate-400">
            <ListTree className="h-3.5 w-3.5" /> Workflows creados
          </p>
          <div className="mt-3 space-y-2">
            {loading ? (
              <p className="px-1 text-xs text-slate-500">Cargando workflows…</p>
            ) : workflows.length === 0 ? (
              <p className="px-1 text-xs text-slate-500">Todavía no hay workflows. Crea uno o usa una plantilla.</p>
            ) : (
              workflows.map((item) => (
                <div
                  key={item.id}
                  className={cn(
                    'flex items-start justify-between gap-2 rounded-2xl border border-slate-200 bg-white p-3 transition hover:border-slate-300 hover:shadow-sm',
                  )}
                >
                  <Link href={`/dashboard/crm/workflows/${item.id}`} className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <p className="truncate text-sm font-semibold text-slate-900">{item.name}</p>
                      <span className="shrink-0 rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-slate-500">
                        {WORKFLOW_STATUS_LABELS[item.status] ?? item.status}
                      </span>
                    </div>
                    <p className="mt-1 text-[11px] text-slate-500">
                      {TRIGGER_LABELS[item.trigger?.kind] ?? item.trigger?.kind ?? 'Webhook'} ·{' '}
                      {item._count?.runs ?? 0} ejecuciones
                    </p>
                    <span className="mt-2 inline-flex items-center gap-1 text-[11px] font-medium text-sky-700">
                      Abrir editor <ArrowRight className="h-3 w-3" />
                    </span>
                  </Link>
                  <Button
                    type="button"
                    variant="outline"
                    size="icon"
                    className="h-8 w-8 shrink-0 rounded-lg text-rose-700 hover:text-rose-800"
                    onClick={() => void handleDelete(item)}
                    disabled={busy}
                    title="Eliminar workflow"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </Button>
                </div>
              ))
            )}
          </div>
        </section>
      </div>
    </div>
  )
}
