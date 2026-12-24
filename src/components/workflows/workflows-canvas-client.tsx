"use client"

import { useCallback, useEffect, useState } from 'react'
import Link from 'next/link'
import {
  Copy,
  History,
  LayoutTemplate,
  ListTree,
  PanelRightClose,
  PanelRightOpen,
  Play,
  Plus,
  Save,
  Trash2,
  Workflow as WorkflowIcon,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { cn } from '@/lib/utils'
import { WORKFLOW_TEMPLATES, type WorkflowTemplate } from '@/lib/workflow-templates'
import { WorkflowCanvas } from '@/components/workflows/workflow-canvas'
import { WorkflowNodeModal } from '@/components/workflows/workflow-node-modal'
import { defaultConfigForKind, NODE_KIND_LABELS } from '@/components/workflows/workflow-node-catalog'
import type { WorkflowDefinition, WorkflowEdge, WorkflowNode, WorkflowTriggerConfig } from '@/lib/workflows'
import type { WorkflowNodeKind, WorkflowTriggerKind } from '@prisma/client'

type WorkflowItem = {
  id: string
  name: string
  description: string | null
  status: string
  webhookToken: string
  trigger: WorkflowTriggerConfig
  definition: WorkflowDefinition
  _count: { runs: number }
}

type JsonResponse<T> = { success?: boolean; data?: T; error?: string }

const ADDABLE_NODE_KINDS: WorkflowNodeKind[] = ['HTTP_REQUEST', 'CONDITION', 'DELAY', 'NOTE', 'ACTION']

const TRIGGER_LABELS: Record<string, string> = {
  WEBHOOK: 'Webhook',
  CRON: 'Programado',
  MANUAL: 'Manual',
  EVENT: 'Evento',
}

const STATUS_LABELS: Record<string, string> = {
  DRAFT: 'Borrador',
  ACTIVE: 'Activo',
  PAUSED: 'Pausado',
  ARCHIVED: 'Archivado',
}

function makeNodeId() {
  return `n-${Math.random().toString(36).slice(2, 9)}`
}

export function WorkflowsCanvasClient() {
  const [workflows, setWorkflows] = useState<WorkflowItem[]>([])
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [feedback, setFeedback] = useState<string | null>(null)

  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [name, setName] = useState('')
  const [description, setDescription] = useState('')
  const [status, setStatus] = useState('DRAFT')
  const [trigger, setTrigger] = useState<WorkflowTriggerConfig>({ kind: 'WEBHOOK', cronExpression: null, eventName: null })
  const [nodes, setNodes] = useState<WorkflowNode[]>([])
  const [edges, setEdges] = useState<WorkflowEdge[]>([])
  const [variables, setVariables] = useState<Record<string, unknown>>({})
  const [editingNodeId, setEditingNodeId] = useState<string | null>(null)

  const [panelOpen, setPanelOpen] = useState(true)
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

  function applyWorkflow(item: WorkflowItem) {
    setSelectedId(item.id)
    setName(item.name)
    setDescription(item.description ?? '')
    setStatus(item.status)
    setTrigger(item.trigger ?? { kind: 'WEBHOOK', cronExpression: null, eventName: null })
    setNodes(item.definition?.nodes ?? [])
    setEdges(item.definition?.edges ?? [])
    setVariables(item.definition?.variables ?? {})
    setEditingNodeId(null)
    setFeedback(null)
  }

  function clearSelection() {
    setSelectedId(null)
    setName('')
    setDescription('')
    setStatus('DRAFT')
    setTrigger({ kind: 'WEBHOOK', cronExpression: null, eventName: null })
    setNodes([])
    setEdges([])
    setVariables({})
    setEditingNodeId(null)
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
        setFeedback(json.error || 'No se pudo crear el workflow.')
        return
      }
      setNewName('')
      applyWorkflow(json.data)
      await load()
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
        setFeedback(json.error || 'No se pudo crear el workflow desde la plantilla.')
        return
      }
      applyWorkflow({
        ...json.data,
        name: template.name,
        description: template.description,
        trigger: template.trigger,
        definition: template.definition,
      })
      await load()
      setFeedback(`Workflow "${template.name}" creado desde plantilla.`)
    } finally {
      setBusy(false)
    }
  }

  async function handleSave() {
    if (!selectedId) return
    setBusy(true)
    setFeedback(null)
    try {
      const response = await fetch(`/api/workflows/${selectedId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name,
          description,
          status,
          triggerJson: trigger,
          definitionJson: { nodes, edges, variables },
        }),
      })
      const json = (await response.json().catch(() => ({}))) as JsonResponse<unknown>
      setFeedback(json.success ? 'Workflow guardado.' : (json.error || 'No se pudo guardar.'))
      if (json.success) await load()
    } finally {
      setBusy(false)
    }
  }

  async function handleRun() {
    if (!selectedId) return
    setBusy(true)
    setFeedback(null)
    try {
      const response = await fetch(`/api/workflows/${selectedId}/run`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: '{}',
      })
      const json = (await response.json().catch(() => ({}))) as JsonResponse<unknown>
      setFeedback(json.success === false ? (json.error || 'Fallo la ejecución') : 'Workflow ejecutado.')
    } finally {
      setBusy(false)
    }
  }

  async function handleDelete() {
    if (!selectedId) return
    if (!window.confirm(`¿Eliminar el workflow "${name || 'sin nombre'}"? Esta acción no se puede deshacer.`)) return
    setBusy(true)
    setFeedback(null)
    try {
      await fetch(`/api/workflows/${selectedId}`, { method: 'DELETE' })
      clearSelection()
      setFeedback('Workflow eliminado.')
      await load()
    } finally {
      setBusy(false)
    }
  }

  async function handleCopyWebhook() {
    const item = workflows.find((workflow) => workflow.id === selectedId)
    if (!item) return
    const url = `${window.location.origin}/api/workflows/webhook/${item.webhookToken}`
    await navigator.clipboard.writeText(url)
    setFeedback('URL de webhook copiada.')
  }

  function addNode(kind: WorkflowNodeKind) {
    if (!selectedId) return
    const node: WorkflowNode = {
      id: makeNodeId(),
      kind,
      label: NODE_KIND_LABELS[kind] ?? kind,
      config: defaultConfigForKind(kind),
    }
    setNodes((current) => [...current, node])
  }

  function updateNode(id: string, patch: Partial<WorkflowNode>) {
    setNodes((current) => current.map((node) => (node.id === id ? { ...node, ...patch } : node)))
  }

  function updateNodeConfig(id: string, key: string, value: unknown) {
    setNodes((current) => current.map((node) => (node.id === id ? { ...node, config: { ...node.config, [key]: value } } : node)))
  }

  function removeNode(id: string) {
    setNodes((current) => current.filter((node) => node.id !== id))
    setEdges((current) => current.filter((edge) => edge.from !== id && edge.to !== id))
  }

  function handleMoveNode(id: string, position: { x: number; y: number }) {
    updateNodeConfig(id, 'position', position)
  }

  function handleConnectEdge(fromId: string, toId: string) {
    setEdges((current) => {
      if (current.some((edge) => edge.from === fromId && edge.to === toId)) return current
      return [...current, { id: `e-${Date.now()}`, from: fromId, to: toId, label: null }]
    })
  }

  function handleEdgeLabel(edgeId: string, label: 'true' | 'false' | null) {
    setEdges((current) => current.map((edge) => (edge.id === edgeId ? { ...edge, label } : edge)))
  }

  return (
    <div className="flex h-[calc(100dvh-8.5rem)] min-h-[540px] overflow-hidden rounded-[28px] border border-slate-200 bg-white shadow-[0_18px_48px_-36px_rgba(15,23,42,0.35)] md:h-[calc(100dvh-5rem)]">
      <div className="flex min-w-0 flex-1 flex-col">
        <div className="flex flex-wrap items-center gap-2 border-b border-slate-100 bg-[linear-gradient(180deg,#ffffff,#f8fbff)] px-4 py-3">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-slate-900 px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.08em] text-white">
            <WorkflowIcon className="h-3.5 w-3.5" /> Lienzo
          </span>

          {selectedId ? (
            <>
              <Input
                value={name}
                onChange={(event) => setName(event.target.value)}
                className="h-9 w-44 rounded-xl text-sm font-semibold"
                aria-label="Nombre del workflow"
              />
              <Select value={status} onValueChange={setStatus}>
                <SelectTrigger className="h-9 w-32 rounded-xl bg-white text-xs">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {(Object.keys(STATUS_LABELS) as Array<keyof typeof STATUS_LABELS>).map((key) => (
                    <SelectItem key={key} value={key}>{STATUS_LABELS[key]}</SelectItem>
                  ))}
                </SelectContent>
              </Select>

              <Select value={trigger.kind} onValueChange={(value) => setTrigger((current) => ({ ...current, kind: value as WorkflowTriggerKind }))}>
                <SelectTrigger className="h-9 w-36 rounded-xl bg-white text-xs">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="WEBHOOK">Webhook</SelectItem>
                  <SelectItem value="CRON">Programado</SelectItem>
                  <SelectItem value="MANUAL">Manual</SelectItem>
                  <SelectItem value="EVENT">Evento</SelectItem>
                </SelectContent>
              </Select>

              {trigger.kind === 'CRON' ? (
                <Input
                  value={trigger.cronExpression ?? ''}
                  onChange={(event) => setTrigger((current) => ({ ...current, cronExpression: event.target.value }))}
                  placeholder="*/15 * * * *"
                  className="h-9 w-32 rounded-xl font-mono text-xs"
                  aria-label="Expresión cron"
                />
              ) : null}

              {trigger.kind === 'WEBHOOK' ? (
                <Button size="sm" variant="outline" className="h-9 rounded-xl" onClick={() => void handleCopyWebhook()} disabled={busy}>
                  <Copy className="mr-1.5 h-3.5 w-3.5" /> Webhook
                </Button>
              ) : null}

              <Button size="sm" variant="outline" className="h-9 rounded-xl" onClick={() => void handleRun()} disabled={busy}>
                <Play className="mr-1.5 h-3.5 w-3.5" /> Ejecutar
              </Button>
              <Button size="sm" className="h-9 rounded-xl" onClick={() => void handleSave()} disabled={busy}>
                <Save className="mr-1.5 h-3.5 w-3.5" /> Guardar
              </Button>
              <Button size="sm" variant="outline" className="h-9 rounded-xl" asChild>
                <Link href={`/dashboard/crm/workflows/${selectedId}`}>
                  <History className="mr-1.5 h-3.5 w-3.5" /> Historial
                </Link>
              </Button>
              <Button size="sm" variant="outline" className="h-9 rounded-xl text-rose-700 hover:text-rose-800" onClick={() => void handleDelete()} disabled={busy}>
                <Trash2 className="mr-1.5 h-3.5 w-3.5" /> Eliminar
              </Button>
            </>
          ) : (
            <p className="text-sm text-slate-500">Selecciona o crea un workflow para empezar a construir el flujo.</p>
          )}

          <Button
            size="icon"
            variant="outline"
            className="ml-auto h-9 w-9 rounded-xl"
            onClick={() => setPanelOpen((current) => !current)}
            title={panelOpen ? 'Ocultar panel' : 'Mostrar panel'}
          >
            {panelOpen ? <PanelRightClose className="h-4 w-4" /> : <PanelRightOpen className="h-4 w-4" />}
          </Button>
        </div>

        <div className="flex flex-wrap items-center gap-2 border-b border-slate-100 px-4 py-2">
          <span className="text-[11px] font-semibold uppercase tracking-[0.14em] text-slate-400">Agregar nodo</span>
          {ADDABLE_NODE_KINDS.map((kind) => (
            <Button
              key={kind}
              type="button"
              variant="outline"
              size="sm"
              className="h-8 rounded-lg"
              onClick={() => addNode(kind)}
              disabled={!selectedId || busy}
            >
              <Plus className="mr-1.5 h-3.5 w-3.5" />
              {NODE_KIND_LABELS[kind] ?? kind}
            </Button>
          ))}
          {feedback ? (
            <span className="ml-auto truncate rounded-full border border-slate-200 bg-slate-50 px-3 py-1 text-xs text-slate-600">{feedback}</span>
          ) : null}
        </div>

        <div className="min-h-0 flex-1 p-3">
          <WorkflowCanvas
            className="h-full"
            height="100%"
            nodes={nodes}
            edges={edges}
            onMoveNode={handleMoveNode}
            onConnectEdge={handleConnectEdge}
            onNodeClick={(id) => setEditingNodeId(id)}
            onEdgeLabel={handleEdgeLabel}
          />
        </div>
      </div>

      {panelOpen ? (
        <aside className="flex w-80 shrink-0 flex-col border-l border-slate-100 bg-slate-50/70">
          <div className="border-b border-slate-100 bg-white/70 px-4 py-3">
            <p className="text-sm font-semibold text-slate-900">Nuevo workflow</p>
            <div className="mt-2 flex gap-2">
              <Input
                value={newName}
                onChange={(event) => setNewName(event.target.value)}
                placeholder="Nombre del workflow"
                className="h-9 text-xs"
              />
              <Button size="sm" className="h-9 rounded-lg" onClick={() => void handleCreate()} disabled={busy}>
                <Plus className="mr-1 h-3.5 w-3.5" /> Crear
              </Button>
            </div>
          </div>

          <div className="min-h-0 flex-1 space-y-5 overflow-y-auto px-3 py-4">
            <section>
              <p className="flex items-center gap-1.5 px-1 text-[11px] font-semibold uppercase tracking-[0.14em] text-slate-400">
                <LayoutTemplate className="h-3.5 w-3.5" /> Plantillas de ejemplo
              </p>
              <div className="mt-2 space-y-2">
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

            <section>
              <p className="flex items-center gap-1.5 px-1 text-[11px] font-semibold uppercase tracking-[0.14em] text-slate-400">
                <ListTree className="h-3.5 w-3.5" /> Workflows creados
              </p>
              <div className="mt-2 space-y-2">
                {loading ? (
                  <p className="px-1 text-xs text-slate-500">Cargando workflows…</p>
                ) : workflows.length === 0 ? (
                  <p className="px-1 text-xs text-slate-500">Todavía no hay workflows. Crea uno o usa una plantilla.</p>
                ) : (
                  workflows.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => applyWorkflow(item)}
                      className={cn(
                        'w-full rounded-2xl border p-3 text-left transition',
                        selectedId === item.id
                          ? 'border-sky-300 bg-sky-50 shadow-sm ring-1 ring-sky-200'
                          : 'border-slate-200 bg-white hover:border-slate-300 hover:shadow-sm'
                      )}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <p className="truncate text-sm font-semibold text-slate-900">{item.name}</p>
                        <span className="shrink-0 rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-slate-500">
                          {STATUS_LABELS[item.status] ?? item.status}
                        </span>
                      </div>
                      <p className="mt-1 text-[11px] text-slate-500">
                        {TRIGGER_LABELS[item.trigger?.kind] ?? item.trigger?.kind ?? 'Webhook'} · {item._count?.runs ?? 0} ejecuciones
                      </p>
                    </button>
                  ))
                )}
              </div>
            </section>
          </div>
        </aside>
      ) : null}

      <WorkflowNodeModal
        node={nodes.find((node) => node.id === editingNodeId) ?? null}
        open={Boolean(editingNodeId)}
        onOpenChange={(open) => {
          if (!open) setEditingNodeId(null)
        }}
        onChangeLabel={(id, label) => updateNode(id, { label })}
        onChangeConfig={updateNodeConfig}
        onDelete={removeNode}
      />
    </div>
  )
}



