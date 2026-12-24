"use client"

import { useCallback, useEffect, useState } from 'react'
import Link from 'next/link'
import { ArrowLeft, ArrowDown, Bug, History, Layers, Play, Plus, Rocket, Save, Settings2, Trash2 } from 'lucide-react'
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
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Textarea } from '@/components/ui/textarea'
import type { WorkflowNodeKind } from '@prisma/client'
import type { WorkflowDefinition, WorkflowEdge, WorkflowNode, WorkflowTriggerConfig } from '@/lib/workflows'
import { NODE_KIND_ACCENTS, RUN_STATUS_BADGE } from '@/lib/workflows/catalog-ui'
import { WorkflowCanvas } from '@/components/workflows/workflow-canvas'
import { WorkflowNodeModal } from '@/components/workflows/workflow-node-modal'
import { WorkflowTriggerFields } from '@/components/workflows/workflow-trigger-fields'
import {
  defaultConfigForKind,
  NODE_KIND_LABELS,
  summarizeNodeConfig,
  WORKFLOW_STATUS_LABELS,
} from '@/components/workflows/workflow-node-catalog'

type InitialWorkflow = {
  id: string
  name: string
  description: string | null
  status: string
  webhookToken: string
  webhookTestToken?: string | null
  trigger: WorkflowTriggerConfig
  definition: WorkflowDefinition
}

type WorkflowVersionItem = {
  id: string
  version: number
  status: string
  changelog: string | null
  createdAt: string
  publishedAt: string | null
}

export type LastRunSummary = {
  id: string
  status: string
  startedAt?: string
  finishedAt?: string | null
  errorMessage?: string | null
  steps: Array<{ nodeId: string; nodeKind?: string; status: string; errorMessage?: string | null }>
}

type RunDetail = {
  id: string
  status: string
  resumeAt?: string | null
  errorMessage?: string | null
  outputJson?: unknown
  steps: Array<{
    id: string
    nodeId: string
    nodeKind: string
    status: string
    durationMs?: number
    errorMessage?: string | null
    inputJson?: unknown
    outputJson?: unknown
  }>
}

type JsonResponse<T> = { success?: boolean; data?: T; error?: string; code?: string; path?: string }

const ADDABLE_NODE_KINDS: WorkflowNodeKind[] = ['HTTP_REQUEST', 'CONDITION', 'DELAY', 'NOTE', 'ACTION']

function makeNodeId() {
  return `n-${Math.random().toString(36).slice(2, 9)}`
}

export function WorkflowEditorClient({
  initialWorkflow,
  initialLastRun = null,
}: {
  initialWorkflow: InitialWorkflow
  initialLastRun?: LastRunSummary | null
}) {
  const [name, setName] = useState(initialWorkflow.name)
  const [description, setDescription] = useState(initialWorkflow.description ?? '')
  const [status, setStatus] = useState(initialWorkflow.status)
  const [trigger, setTrigger] = useState<WorkflowTriggerConfig>(initialWorkflow.trigger)
  const [nodes, setNodes] = useState<WorkflowNode[]>(initialWorkflow.definition.nodes)
  const [edges, setEdges] = useState<WorkflowEdge[]>(initialWorkflow.definition.edges)
  const [variablesText, setVariablesText] = useState(JSON.stringify(initialWorkflow.definition.variables, null, 2))
  const [feedback, setFeedback] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [view, setView] = useState<'list' | 'canvas'>('list')
  const [editingNodeId, setEditingNodeId] = useState<string | null>(null)
  const [webhookTestToken, setWebhookTestToken] = useState<string | null>(initialWorkflow.webhookTestToken ?? null)
  const [versionsOpen, setVersionsOpen] = useState(false)
  const [versions, setVersions] = useState<WorkflowVersionItem[]>([])
  const [versionsLoading, setVersionsLoading] = useState(false)
  const [publishing, setPublishing] = useState(false)
  const [lastRun, setLastRun] = useState<LastRunSummary | null>(initialLastRun)
  const [sampleContext, setSampleContext] = useState<unknown>(null)
  const [debugOpen, setDebugOpen] = useState(false)
  const [debugBusy, setDebugBusy] = useState(false)
  const [debugRunId, setDebugRunId] = useState<string | null>(null)
  const [debugDetail, setDebugDetail] = useState<RunDetail | null>(null)
  const [debugStopNodeId, setDebugStopNodeId] = useState('')
  const [debugStepByStep, setDebugStepByStep] = useState(true)
  const [debugInput, setDebugInput] = useState('')
  const [debugFeedback, setDebugFeedback] = useState<string | null>(null)

  function parseVariables(): Record<string, unknown> {
    try {
      const value = JSON.parse(variablesText)
      return value && typeof value === 'object' && !Array.isArray(value) ? value as Record<string, unknown> : {}
    } catch {
      return {}
    }
  }

  function describeError(json: JsonResponse<unknown>) {
    const base = json.error || 'No se pudo completar la operación.'
    const detail = [json.code, json.path].filter(Boolean).join(' · ')
    return detail ? `${base} (${detail})` : base
  }

  // F8: refresca el último run (badges del lienzo) y su contexto para la vista previa de variables.
  const refreshLastRun = useCallback(async () => {
    try {
      const response = await fetch(`/api/workflows/${initialWorkflow.id}/runs?limit=1`, { cache: 'no-store' })
      const json = (await response.json().catch(() => ({}))) as JsonResponse<unknown[]> & {
        latestRun?: LastRunSummary | null
      }
      if (json.latestRun !== undefined) setLastRun(json.latestRun)
      if (json.latestRun?.id) {
        const detailResponse = await fetch(`/api/workflows/runs/${json.latestRun.id}`, { cache: 'no-store' })
        const detailJson = (await detailResponse.json().catch(() => ({}))) as JsonResponse<RunDetail>
        if (detailJson.success && detailJson.data?.outputJson) setSampleContext(detailJson.data.outputJson)
      }
    } catch {
      // El refresco de estado no debe romper la edición.
    }
  }, [initialWorkflow.id])

  useEffect(() => {
    void refreshLastRun()
  }, [refreshLastRun])

  async function saveWorkflow(): Promise<boolean> {
    setBusy(true)
    setFeedback(null)
    try {
      const variables = parseVariables()
      const response = await fetch(`/api/workflows/${initialWorkflow.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, description, status, triggerJson: trigger, definitionJson: { nodes, edges, variables } }),
      })
      const json = (await response.json().catch(() => ({}))) as JsonResponse<{
        status?: string
        webhookTestToken?: string | null
      }>
      if (!json.success) {
        setFeedback(describeError(json))
        return false
      }
      if (json.data?.webhookTestToken) setWebhookTestToken(json.data.webhookTestToken)
      if (json.data?.status) setStatus(json.data.status)
      setFeedback('Workflow guardado.')
      return true
    } finally {
      setBusy(false)
    }
  }

  async function handleSave() {
    await saveWorkflow()
  }

  async function handlePublish() {
    setPublishing(true)
    setFeedback(null)
    try {
      const saved = await saveWorkflow()
      if (!saved) return
      const response = await fetch(`/api/workflows/${initialWorkflow.id}/publish`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: '{}',
      })
      const json = (await response.json().catch(() => ({}))) as JsonResponse<{ version?: number }>
      if (!json.success) {
        setFeedback(describeError(json))
        return
      }
      setStatus('ACTIVE')
      setFeedback(`Workflow publicado${json.data?.version ? ` (versión ${json.data.version})` : ''}.`)
      if (versionsOpen) await loadVersions()
    } finally {
      setPublishing(false)
    }
  }

  async function loadVersions() {
    setVersionsLoading(true)
    try {
      const response = await fetch(`/api/workflows/${initialWorkflow.id}/versions`, { cache: 'no-store' })
      const json = (await response.json().catch(() => ({}))) as JsonResponse<WorkflowVersionItem[]>
      if (!json.success) {
        setFeedback(describeError(json))
        return
      }
      setVersions(Array.isArray(json.data) ? json.data : [])
    } finally {
      setVersionsLoading(false)
    }
  }

  async function openVersions() {
    setVersionsOpen(true)
    await loadVersions()
  }

  async function handleRun() {
    setBusy(true)
    setFeedback(null)
    try {
      const response = await fetch(`/api/workflows/${initialWorkflow.id}/run`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: '{}',
      })
      const json = (await response.json().catch(() => ({}))) as JsonResponse<{ status?: string; runId?: string }>
      setFeedback(json.success === false ? describeError(json) : 'Workflow ejecutado.')
      await refreshLastRun()
    } finally {
      setBusy(false)
    }
  }

  async function loadRunDetail(runId: string) {
    const response = await fetch(`/api/workflows/runs/${runId}`, { cache: 'no-store' })
    const json = (await response.json().catch(() => ({}))) as JsonResponse<RunDetail>
    if (json.success && json.data) {
      setDebugDetail(json.data)
      setDebugRunId(json.data.id)
      if (json.data.outputJson) setSampleContext(json.data.outputJson)
    }
    return json
  }

  function parseDebugInput(): Record<string, unknown> | null | 'invalid' {
    const raw = debugInput.trim()
    if (!raw) return null
    try {
      const parsed = JSON.parse(raw)
      if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return 'invalid'
      return parsed as Record<string, unknown>
    } catch {
      return 'invalid'
    }
  }

  async function startDebug() {
    setDebugBusy(true)
    setDebugFeedback(null)
    try {
      const override = parseDebugInput()
      if (override === 'invalid') {
        setDebugFeedback('Los datos de entrada deben ser un objeto JSON.')
        return
      }
      const body: Record<string, unknown> = { mode: 'debug' }
      if (!debugStepByStep && debugStopNodeId) body.stopAfterNodeId = debugStopNodeId
      if (debugStepByStep) body.stepByStep = true
      if (override) body.inputOverride = override
      const response = await fetch(`/api/workflows/${initialWorkflow.id}/run`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      })
      const json = (await response.json().catch(() => ({}))) as JsonResponse<{
        runId?: string
        status?: string
        debugPausedAtNodeId?: string
      }>
      if (!json.success) {
        setDebugFeedback(describeError(json))
        return
      }
      const runId = json.data?.runId
      if (runId) {
        await loadRunDetail(runId)
        setDebugFeedback(
          json.data?.status === 'WAITING'
            ? `Ejecución pausada${json.data.debugPausedAtNodeId ? ` tras el nodo ${json.data.debugPausedAtNodeId}` : ''}.`
            : 'Depuración completada.',
        )
      }
      await refreshLastRun()
    } finally {
      setDebugBusy(false)
    }
  }

  async function resumeDebug(stepByStep: boolean) {
    if (!debugRunId) return
    setDebugBusy(true)
    setDebugFeedback(null)
    try {
      const response = await fetch(`/api/workflows/runs/${debugRunId}/resume`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ stepByStep }),
      })
      const json = (await response.json().catch(() => ({}))) as JsonResponse<{
        status?: string
        debugPausedAtNodeId?: string
      }>
      if (!json.success) {
        setDebugFeedback(describeError(json))
        return
      }
      await loadRunDetail(debugRunId)
      setDebugFeedback(
        json.data?.status === 'WAITING'
          ? `Ejecución pausada${json.data.debugPausedAtNodeId ? ` tras el nodo ${json.data.debugPausedAtNodeId}` : ''}.`
          : 'Depuración completada.',
      )
      await refreshLastRun()
    } finally {
      setDebugBusy(false)
    }
  }

  async function cancelDebugRun() {
    if (!debugRunId) return
    setDebugBusy(true)
    setDebugFeedback(null)
    try {
      const response = await fetch(`/api/workflows/runs/${debugRunId}/cancel`, { method: 'POST' })
      const json = (await response.json().catch(() => ({}))) as JsonResponse<{ canceled?: boolean }>
      if (!json.success) {
        setDebugFeedback(json.error || 'No se pudo cancelar la ejecución.')
        return
      }
      await loadRunDetail(debugRunId)
      await refreshLastRun()
      setDebugFeedback(json.data?.canceled ? 'Ejecución cancelada.' : 'La ejecución ya había terminado.')
    } finally {
      setDebugBusy(false)
    }
  }

  function addNode(kind: WorkflowNodeKind) {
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

  function handleEdgeLabel(edgeId: string, label: 'true' | 'false' | 'error' | null) {
    setEdges((current) => current.map((edge) => (edge.id === edgeId ? { ...edge, label } : edge)))
  }

  return (
    <div className="space-y-5">
      <div className="rounded-[28px] border border-slate-200 bg-white p-5 shadow-[0_18px_48px_-36px_rgba(15,23,42,0.35)]">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <Link href="/dashboard/crm/workflows" className="inline-flex items-center gap-2 text-sm font-medium text-slate-500 hover:text-slate-800">
              <ArrowLeft className="h-4 w-4" />Volver a Workflows
            </Link>
            <h1 className="mt-2 text-2xl font-semibold text-slate-950">{name || 'Workflow'}</h1>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" className="h-10 rounded-xl" onClick={() => void handleRun()} disabled={busy}>
              <Play className="mr-2 h-4 w-4" />Ejecutar
            </Button>
            <Button
              variant="outline"
              className="h-10 rounded-xl"
              onClick={() => {
                setDebugFeedback(null)
                setDebugOpen(true)
              }}
              disabled={busy}
            >
              <Bug className="mr-2 h-4 w-4" />Depurar
            </Button>
            <Button variant="outline" className="h-10 rounded-xl" asChild>
              <Link href="#historial">
                <History className="mr-2 h-4 w-4" />Historial
              </Link>
            </Button>
            <Button variant="outline" className="h-10 rounded-xl" onClick={() => void openVersions()}>
              <Layers className="mr-2 h-4 w-4" />Versiones
            </Button>
            <Button className="h-10 rounded-xl" onClick={() => void handleSave()} disabled={busy}>
              <Save className="mr-2 h-4 w-4" />Guardar
            </Button>
            <Button variant="outline" className="h-10 rounded-xl" onClick={() => void handlePublish()} disabled={busy || publishing}>
              <Rocket className="mr-2 h-4 w-4" />{publishing ? 'Publicando…' : 'Publicar'}
            </Button>
          </div>
        </div>

        <div className="mt-4 grid gap-3 md:grid-cols-2">
          <div className="grid gap-1.5">
            <Label>Nombre</Label>
            <Input value={name} onChange={(e) => setName(e.target.value)} className="h-11 rounded-xl" />
          </div>
          <div className="grid gap-1.5">
            <Label>Estado</Label>
            <Select value={status} onValueChange={setStatus}>
              <SelectTrigger className="h-11 rounded-xl bg-white"><SelectValue /></SelectTrigger>
              <SelectContent>
                {(Object.keys(WORKFLOW_STATUS_LABELS) as string[]).map((key) => (
                  <SelectItem key={key} value={key}>{WORKFLOW_STATUS_LABELS[key]}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="grid gap-1.5 md:col-span-2">
            <Label>Descripción</Label>
            <Textarea value={description} onChange={(e) => setDescription(e.target.value)} rows={2} className="rounded-2xl" />
          </div>
        </div>
        {feedback ? <p className="mt-3 rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-700">{feedback}</p> : null}
      </div>

      <div className="rounded-[28px] border border-sky-200 bg-sky-50/40 p-5">
        <div>
          <p className="text-sm font-semibold text-slate-900">Disparador</p>
          <p className="mt-1 text-xs text-slate-500">
            Define cómo se inicia el workflow y cómo responde su webhook.
          </p>
        </div>
        <div className="mt-3 rounded-2xl bg-white/70 p-3">
          <WorkflowTriggerFields
            trigger={trigger}
            onChange={setTrigger}
            webhookToken={initialWorkflow.webhookToken}
            webhookTestToken={webhookTestToken}
          />
        </div>
      </div>

      <div className="rounded-[28px] border border-slate-200 bg-white p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-sm font-semibold text-slate-900">Nodos</p>
            <p className="mt-1 text-xs text-slate-500">Arrastra los nodos en el lienzo para organizarlos. Agrega nodos para construir la automatización.</p>
          </div>
          <div className="flex gap-2">
            <Button type="button" variant={view === 'list' ? 'default' : 'outline'} className="h-9 rounded-xl" onClick={() => setView('list')}>Lista</Button>
            <Button type="button" variant={view === 'canvas' ? 'default' : 'outline'} className="h-9 rounded-xl" onClick={() => setView('canvas')}>Lienzo</Button>
          </div>
        </div>
        {view === 'list' ? (
        <div className="mt-4 space-y-2">
          {nodes.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-200 p-6 text-center text-sm text-slate-500">Todavía no hay nodos.</div>
          ) : (
            nodes.map((node, index) => (
              <div key={node.id}>
                {index > 0 ? (
                  <div className="flex justify-center py-1 text-slate-300"><ArrowDown className="h-4 w-4" /></div>
                ) : null}
                <div className="rounded-2xl border border-slate-200 bg-slate-50/60 p-4">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className={`rounded-full px-2.5 py-1 text-[11px] font-semibold uppercase tracking-[0.08em] ${NODE_KIND_ACCENTS[node.kind]?.badge ?? 'bg-slate-900 text-white'}`}>{NODE_KIND_LABELS[node.kind] ?? node.kind}</span>
                        <Input value={node.label} onChange={(e) => updateNode(node.id, { label: e.target.value })} className="h-9 w-48 rounded-lg" />
                      </div>
                      <p className="mt-2 truncate text-xs text-slate-500">{summarizeNodeConfig(node) || 'Sin configuración'}</p>
                    </div>
                    <div className="flex items-center gap-2">
                      <Button type="button" variant="outline" className="h-9 rounded-xl" onClick={() => setEditingNodeId(node.id)}>
                        <Settings2 className="mr-2 h-4 w-4" />Configurar
                      </Button>
                      <Button type="button" variant="outline" className="h-9 rounded-xl text-rose-700 hover:text-rose-700" onClick={() => removeNode(node.id)}>
                        <Trash2 className="mr-2 h-4 w-4" />Quitar
                      </Button>
                    </div>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>
        ) : (
          <WorkflowCanvas
            nodes={nodes}
            edges={edges}
            nodeStatus={Object.fromEntries((lastRun?.steps ?? []).map((step) => [step.nodeId, step.status]))}
            onMoveNode={handleMoveNode}
            onConnectEdge={handleConnectEdge}
            onNodeClick={(id) => setEditingNodeId(id)}
            onEdgeLabel={handleEdgeLabel}
          />
        )}
        <p className="mt-3 text-[11px] leading-5 text-slate-500">
          Colores por tipo de nodo · badge = estado del último run · aristas: Sí/No en condiciones y
          Error como rama de error · si dos ramas llegan al mismo nodo, solo la primera ejecuta
          (DUPLICATE_JOIN).
        </p>
        <div className="mt-4 flex flex-wrap gap-2">
          {ADDABLE_NODE_KINDS.map((kind) => (
            <Button key={kind} type="button" variant="outline" className="h-9 rounded-xl" onClick={() => addNode(kind)}>
              <Plus className="mr-2 h-4 w-4" />{NODE_KIND_LABELS[kind] ?? kind}
            </Button>
          ))}
        </div>
      </div>

      <div className="rounded-[28px] border border-slate-200 bg-white p-5">
        <p className="text-sm font-semibold text-slate-900">Variables</p>
        <p className="mt-1 text-xs text-slate-500">Objeto JSON con variables reutilizables en las URLs usando {'{{variable}}'}.</p>
        <Textarea value={variablesText} onChange={(e) => setVariablesText(e.target.value)} rows={6} className="mt-3 rounded-2xl font-mono text-xs" />
        <div className="mt-3 flex flex-wrap items-center gap-1.5 rounded-2xl border border-slate-200 bg-slate-50/60 p-3">
          <span className="text-[11px] font-semibold uppercase tracking-[0.12em] text-slate-400">Variables disponibles</span>
          {Object.keys(parseVariables()).map((key) => (
            <code key={key} className="rounded-md bg-white px-1.5 py-0.5 text-[11px] text-slate-700">{`{{${key}}}`}</code>
          ))}
          <code className="rounded-md bg-white px-1.5 py-0.5 text-[11px] text-slate-500">{'{{trigger.body}}'}</code>
          <code className="rounded-md bg-white px-1.5 py-0.5 text-[11px] text-slate-500">{'{{trigger.query}}'}</code>
          <code className="rounded-md bg-white px-1.5 py-0.5 text-[11px] text-slate-500">{'{{steps.<nodo>.<salida>}}'}</code>
        </div>
      </div>

      <WorkflowNodeModal
        node={nodes.find((node) => node.id === editingNodeId) ?? null}
        open={Boolean(editingNodeId)}
        onOpenChange={(open) => {
          if (!open) setEditingNodeId(null)
        }}
        onChangeLabel={(id, label) => updateNode(id, { label })}
        onChangeConfig={updateNodeConfig}
        onDelete={removeNode}
        trigger={trigger}
        onChangeTrigger={setTrigger}
        webhookToken={initialWorkflow.webhookToken}
        webhookTestToken={webhookTestToken}
        variables={parseVariables()}
        nodes={nodes}
        sample={sampleContext}
      />

      <Dialog open={debugOpen} onOpenChange={setDebugOpen}>
        <DialogContent className="max-h-[85vh] overflow-y-auto sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle>Depuración paso a paso</DialogTitle>
            <DialogDescription>
              Ejecuta el borrador guardando el contexto redactado por paso. Puedes detenerte tras un
              nodo y continuar cuando quieras.
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-3">
            <div className="grid gap-1.5">
              <Label>Detener después de</Label>
              <Select
                value={debugStepByStep ? 'STEP' : debugStopNodeId || 'STEP'}
                onValueChange={(value) => {
                  if (value === 'STEP') {
                    setDebugStepByStep(true)
                    setDebugStopNodeId('')
                    return
                  }
                  setDebugStepByStep(false)
                  setDebugStopNodeId(value)
                }}
              >
                <SelectTrigger className="h-10 rounded-xl bg-white">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="STEP">Paso a paso (cada nodo)</SelectItem>
                  {nodes
                    .filter((node) => node.kind !== 'NOTE' && node.kind !== 'TRIGGER')
                    .map((node) => (
                      <SelectItem key={node.id} value={node.id}>
                        {node.label || NODE_KIND_LABELS[node.kind] || node.id}
                      </SelectItem>
                    ))}
                </SelectContent>
              </Select>
            </div>

            <div className="grid gap-1.5">
              <Label>Datos de entrada (JSON, opcional)</Label>
              <Textarea
                value={debugInput}
                onChange={(event) => setDebugInput(event.target.value)}
                rows={3}
                className="rounded-2xl font-mono text-xs"
                placeholder='{"nombre":"Ana"}'
              />
            </div>

            <div className="flex flex-wrap gap-2">
              <Button type="button" className="rounded-xl" onClick={() => void startDebug()} disabled={debugBusy}>
                <Bug className="mr-2 h-4 w-4" />
                {debugBusy ? 'Ejecutando…' : 'Iniciar depuración'}
              </Button>
              {debugRunId ? (
                <>
                  <Button
                    type="button"
                    variant="outline"
                    className="rounded-xl"
                    onClick={() => void resumeDebug(true)}
                    disabled={debugBusy || debugDetail?.status !== 'WAITING'}
                  >
                    Continuar un paso
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    className="rounded-xl"
                    onClick={() => void resumeDebug(false)}
                    disabled={debugBusy || debugDetail?.status !== 'WAITING'}
                  >
                    Reanudar hasta el final
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    className="rounded-xl text-rose-700 hover:text-rose-700"
                    onClick={() => void cancelDebugRun()}
                    disabled={
                      debugBusy ||
                      !['WAITING', 'RUNNING'].includes(debugDetail?.status ?? '')
                    }
                  >
                    Cancelar ejecución
                  </Button>
                </>
              ) : null}
            </div>

            {debugFeedback ? (
              <p className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-700">
                {debugFeedback}
              </p>
            ) : null}

            {debugDetail ? (
              <div className="grid gap-2">
                <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                  <span
                    className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${RUN_STATUS_BADGE[debugDetail.status] ?? 'bg-slate-100 text-slate-600'}`}
                  >
                    {debugDetail.status}
                  </span>
                  <span>Run {debugDetail.id}</span>
                </div>
                {debugDetail.errorMessage ? (
                  <p className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
                    {debugDetail.errorMessage}
                  </p>
                ) : null}
                {debugDetail.steps.map((step) => (
                  <details key={step.id} className="rounded-xl border border-slate-200 px-3 py-2">
                    <summary className="cursor-pointer text-xs font-semibold text-slate-700">
                      {NODE_KIND_LABELS[step.nodeKind as WorkflowNodeKind] ?? step.nodeKind} · {step.status}
                      {typeof step.durationMs === 'number' ? ` · ${step.durationMs} ms` : ''}
                    </summary>
                    {step.errorMessage ? (
                      <p className="mt-1 text-xs text-rose-600">{step.errorMessage}</p>
                    ) : null}
                    <pre className="mt-2 overflow-auto whitespace-pre-wrap font-mono text-[11px] text-slate-700">
                      {JSON.stringify({ input: step.inputJson, output: step.outputJson }, null, 2)}
                    </pre>
                  </details>
                ))}
              </div>
            ) : null}
          </div>
          <DialogFooter>
            <Button type="button" onClick={() => setDebugOpen(false)}>
              Cerrar
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={versionsOpen} onOpenChange={setVersionsOpen}>
        <DialogContent className="max-h-[80vh] overflow-y-auto sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Versiones publicadas</DialogTitle>
            <DialogDescription>
              Cada publicación congela la definición y el disparador usados en producción.
            </DialogDescription>
          </DialogHeader>
          {versionsLoading ? (
            <p className="text-sm text-slate-500">Cargando versiones…</p>
          ) : versions.length === 0 ? (
            <p className="text-sm text-slate-500">Todavía no hay versiones publicadas.</p>
          ) : (
            <div className="space-y-2">
              {versions.map((version) => (
                <div key={version.id} className="rounded-xl border border-slate-200 px-3 py-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-semibold text-slate-800">Versión {version.version}</span>
                    <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-semibold uppercase text-emerald-700">
                      {version.status}
                    </span>
                  </div>
                  <p className="mt-1 text-[11px] text-slate-500">
                    {version.publishedAt
                      ? new Date(version.publishedAt).toLocaleString('es-CO')
                      : version.createdAt
                        ? new Date(version.createdAt).toLocaleString('es-CO')
                        : ''}
                  </p>
                  {version.changelog ? <p className="mt-1 text-xs text-slate-600">{version.changelog}</p> : null}
                </div>
              ))}
            </div>
          )}
          <DialogFooter>
            <Button type="button" variant="outline" className="rounded-xl" onClick={() => void loadVersions()} disabled={versionsLoading}>
              Recargar
            </Button>
            <Button type="button" className="rounded-xl" onClick={() => setVersionsOpen(false)}>
              Cerrar
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}

