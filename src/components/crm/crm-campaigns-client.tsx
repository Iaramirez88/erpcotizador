'use client'

import { useCallback, useEffect, useState } from 'react'
import { Ban, BarChart3, Copy, Pause, Play, Plus, RefreshCw, Trash2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { useToast } from '@/hooks/use-toast'
import { cn } from '@/lib/utils'

type Campaign = {
  id: string
  name: string
  channel: string
  status: string
  communicationType?: string
  createdAt: string
  scheduledAt?: string | null
  _count?: { recipients: number }
  audience?: { eligibleContacts: number; excludedContacts: number } | null
}

type DashboardStats = {
  totalCampaigns: number
  activeCampaigns: number
  scheduledCampaigns: number
  sent: number
  delivered: number
  read: number
  failed: number
  replied: number
  byChannel: Array<{ channel: string; count: number }>
}

type Account = { id: string; name: string; provider: string; status: string }

const CHANNEL_LABELS: Record<string, string> = { WHATSAPP: 'WhatsApp', INSTAGRAM: 'Instagram', MESSENGER: 'Messenger' }

const STATUS_LABELS: Record<string, string> = {
  DRAFT: 'Borrador',
  IN_REVIEW: 'En revisión',
  SCHEDULED: 'Programada',
  PREPARING: 'Preparando',
  SENDING: 'Enviando',
  PAUSED: 'Pausada',
  COMPLETED: 'Completada',
  CANCELLED: 'Cancelada',
  FAILED: 'Fallida',
}

const STATUS_STYLES: Record<string, string> = {
  DRAFT: 'bg-slate-100 text-slate-600',
  IN_REVIEW: 'bg-amber-50 text-amber-700',
  SCHEDULED: 'bg-sky-50 text-sky-700',
  PREPARING: 'bg-violet-50 text-violet-700',
  SENDING: 'bg-emerald-50 text-emerald-700',
  PAUSED: 'bg-amber-50 text-amber-700',
  COMPLETED: 'bg-blue-50 text-blue-700',
  CANCELLED: 'bg-rose-50 text-rose-700',
  FAILED: 'bg-rose-100 text-rose-800',
}

export function CrmCampaignsClient() {
  const { toast } = useToast()
  const [tab, setTab] = useState<'dashboard' | 'list'>('dashboard')
  const [campaigns, setCampaigns] = useState<Campaign[]>([])
  const [stats, setStats] = useState<DashboardStats | null>(null)
  const [accounts, setAccounts] = useState<Account[]>([])
  const [loading, setLoading] = useState(true)
  const [wizardOpen, setWizardOpen] = useState(false)
  const [editing, setEditing] = useState<Campaign | null>(null)

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const [campaignsRes, statsRes, accountsRes] = await Promise.all([
        fetch('/api/crm/campaigns', { cache: 'no-store' }),
        fetch('/api/crm/campaigns/dashboard', { cache: 'no-store' }),
        fetch('/api/crm/campaigns/accounts', { cache: 'no-store' }),
      ])
      if (campaignsRes.ok) setCampaigns((await campaignsRes.json()).data ?? [])
      if (statsRes.ok) setStats((await statsRes.json()).data ?? null)
      if (accountsRes.ok) setAccounts((await accountsRes.json()).data ?? [])
    } catch {
      toast({ title: 'No se pudieron cargar las campañas', variant: 'destructive' })
    } finally {
      setLoading(false)
    }
  }, [toast])

  useEffect(() => {
    void load()
  }, [load])

  const act = async (id: string, action: 'pause' | 'resume' | 'cancel') => {
    const res = await fetch(`/api/crm/campaigns/${id}/status`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action }),
    })
    if (!res.ok) {
      const body = await res.json().catch(() => ({}))
      toast({ title: body?.error || 'No se pudo actualizar la campaña', variant: 'destructive' })
      return
    }
    toast({ title: 'Campaña actualizada' })
    void load()
  }

  const duplicate = async (id: string) => {
    const res = await fetch(`/api/crm/campaigns/${id}/duplicate`, { method: 'POST' })
    if (!res.ok) toast({ title: 'No se pudo duplicar la campaña', variant: 'destructive' })
    else {
      toast({ title: 'Campaña duplicada' })
      void load()
    }
  }

  const remove = async (id: string) => {
    const res = await fetch(`/api/crm/campaigns/${id}`, { method: 'DELETE' })
    if (!res.ok) toast({ title: 'No se pudo eliminar la campaña', variant: 'destructive' })
    else {
      toast({ title: 'Campaña eliminada' })
      void load()
    }
  }

  const openNew = () => {
    setEditing(null)
    setWizardOpen(true)
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-lg font-semibold text-slate-900">Campañas y Difusión</h1>
          <p className="text-xs text-slate-500">Crea, programa y mide campañas de comunicación desde tu CRM.</p>
        </div>
        <div className="flex items-center gap-2">
          <Button size="sm" variant="outline" onClick={() => void load()} disabled={loading}>
            <RefreshCw className={cn('h-3.5 w-3.5', loading && 'animate-spin')} /> Actualizar
          </Button>
          <Button size="sm" onClick={openNew}>
            <Plus className="h-3.5 w-3.5" /> Crear campaña
          </Button>
        </div>
      </div>

      <div className="flex gap-1 border-b border-slate-200">
        <button
          onClick={() => setTab('dashboard')}
          className={cn('px-3 py-2 text-xs font-medium', tab === 'dashboard' ? 'border-b-2 border-slate-900 text-slate-900' : 'text-slate-500')}
        >
          Dashboard
        </button>
        <button
          onClick={() => setTab('list')}
          className={cn('px-3 py-2 text-xs font-medium', tab === 'list' ? 'border-b-2 border-slate-900 text-slate-900' : 'text-slate-500')}
        >
          Campañas
        </button>
      </div>

      {tab === 'dashboard' ? (
        <Dashboard stats={stats} loading={loading} onNew={openNew} />
      ) : (
        <CampaignTable
          campaigns={campaigns}
          loading={loading}
          onEdit={(c) => {
            setEditing(c)
            setWizardOpen(true)
          }}
          onDuplicate={duplicate}
          onDelete={remove}
          onAction={act}
        />
      )}

      {wizardOpen && (
        <CampaignWizard
          accounts={accounts}
          editing={editing}
          onClose={() => {
            setWizardOpen(false)
            setEditing(null)
          }}
          onDone={() => {
            setWizardOpen(false)
            setEditing(null)
            void load()
          }}
        />
      )}
    </div>
  )
}

function Dashboard({ stats, loading, onNew }: { stats: DashboardStats | null; loading: boolean; onNew: () => void }) {
  if (loading && !stats) return <div className="rounded-xl border border-slate-200 bg-white p-4 text-xs text-slate-500">Cargando…</div>
  if (!stats) return <div className="rounded-xl border border-slate-200 bg-white p-4 text-xs text-slate-500">Sin datos.</div>

  const pct = (n: number, d: number) => (d ? `${Math.round((n / d) * 1000) / 10}%` : '—')

  const cards: Array<{ label: string; value: string | number }> = [
    { label: 'Total campañas', value: stats.totalCampaigns },
    { label: 'Activas', value: stats.activeCampaigns },
    { label: 'Programadas', value: stats.scheduledCampaigns },
    { label: 'Mensajes enviados', value: stats.sent },
    { label: 'Entregados', value: stats.delivered },
    { label: 'Leídos', value: stats.read },
    { label: 'Fallidos', value: stats.failed },
    { label: 'Respuestas', value: stats.replied },
  ]

  return (
    <div className="space-y-3">
      <div className="grid grid-cols-2 gap-2 md:grid-cols-4">
        {cards.map((card) => (
          <div key={card.label} className="rounded-xl border border-slate-200 bg-white p-3 shadow-sm">
            <div className="text-xl font-semibold text-slate-900">{card.value}</div>
            <div className="text-[11px] text-slate-500">{card.label}</div>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-3 gap-2">
        <Metric label="Tasa de entrega" value={pct(stats.delivered, stats.sent)} />
        <Metric label="Tasa de lectura" value={pct(stats.read, stats.delivered)} />
        <Metric label="Tasa de respuesta" value={pct(stats.replied, stats.delivered)} />
      </div>

      <div className="rounded-xl border border-slate-200 bg-white p-3 shadow-sm">
        <h2 className="mb-2 text-xs font-semibold text-slate-700">Mensajes por canal</h2>
        <div className="space-y-1.5">
          {stats.byChannel.length ? (
            stats.byChannel.map((row) => (
              <div key={row.channel} className="flex items-center gap-2">
                <span className="w-28 text-[11px] text-slate-600">{CHANNEL_LABELS[row.channel] ?? row.channel}</span>
                <div className="h-2 flex-1 overflow-hidden rounded bg-slate-100">
                  <div className="h-2 rounded bg-slate-700" style={{ width: `${Math.min(100, (row.count / Math.max(1, stats.sent)) * 100)}%` }} />
                </div>
                <span className="text-[11px] text-slate-500">{row.count}</span>
              </div>
            ))
          ) : (
            <p className="text-[11px] text-slate-500">Sin envíos registrados.</p>
          )}
        </div>
      </div>

      <Button size="sm" onClick={onNew}>
        <Plus className="h-3.5 w-3.5" /> Crear campaña
      </Button>
    </div>
  )
}

function Metric({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl border border-slate-200 bg-white p-3 shadow-sm">
      <div className="text-base font-semibold text-slate-900">{value}</div>
      <div className="text-[11px] text-slate-500">{label}</div>
    </div>
  )
}

function CampaignTable({ campaigns, loading, onEdit, onDuplicate, onDelete, onAction }: {
  campaigns: Campaign[]
  loading: boolean
  onEdit: (c: Campaign) => void
  onDuplicate: (id: string) => void
  onDelete: (id: string) => void
  onAction: (id: string, action: 'pause' | 'resume' | 'cancel') => void
}) {
  if (loading) return <div className="rounded-xl border border-slate-200 bg-white p-4 text-xs text-slate-500">Cargando…</div>
  if (!campaigns.length) {
    return <div className="rounded-xl border border-slate-200 bg-white p-8 text-center text-xs text-slate-500">Aún no hay campañas. Crea la primera.</div>
  }

  return (
    <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white shadow-sm">
      <table className="w-full min-w-[760px] text-sm">
        <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
          <tr>
            <th className="sticky left-0 z-10 border-r border-border bg-slate-50 px-3 py-2.5 font-medium">Nombre</th>
            <th className="px-3 py-2.5 font-medium">Canal</th>
            <th className="px-3 py-2.5 font-medium">Audiencia</th>
            <th className="px-3 py-2.5 font-medium">Estado</th>
            <th className="px-3 py-2.5 font-medium">Creada</th>
            <th className="sticky right-0 z-10 border-l border-border bg-slate-50 px-3 py-2.5 font-medium">Acciones</th>
          </tr>
        </thead>
        <tbody>
          {campaigns.map((c) => (
            <tr key={c.id} className="border-b border-slate-100 last:border-0">
              <td className="sticky left-0 z-10 border-r border-border bg-white px-3 py-2.5 font-medium text-slate-900">{c.name}</td>
              <td className="px-3 py-2.5 text-slate-600">{CHANNEL_LABELS[c.channel] ?? c.channel}</td>
              <td className="px-3 py-2.5 text-slate-600">{c.audience?.eligibleContacts ?? c._count?.recipients ?? 0}</td>
              <td className="px-3 py-2.5">
                <span className={cn('rounded-full px-2 py-0.5 text-[11px] font-medium', STATUS_STYLES[c.status] ?? '')}>
                  {STATUS_LABELS[c.status] ?? c.status}
                </span>
              </td>
              <td className="px-3 py-2.5 text-slate-500">{new Date(c.createdAt).toLocaleDateString()}</td>
              <td className="sticky right-0 z-10 border-l border-border bg-white px-3 py-2.5">
                <div className="flex items-center gap-0.5">
                  {c.status === 'DRAFT' || c.status === 'IN_REVIEW' ? (
                    <IconBtn title="Editar" onClick={() => onEdit(c)}><BarChart3 className="h-3.5 w-3.5" /></IconBtn>
                  ) : null}
                  <IconBtn title="Duplicar" onClick={() => onDuplicate(c.id)}><Copy className="h-3.5 w-3.5" /></IconBtn>
                  {c.status === 'SENDING' || c.status === 'SCHEDULED' ? (
                    <IconBtn title="Pausar" onClick={() => onAction(c.id, 'pause')}><Pause className="h-3.5 w-3.5" /></IconBtn>
                  ) : null}
                  {c.status === 'PAUSED' ? (
                    <IconBtn title="Reanudar" onClick={() => onAction(c.id, 'resume')}><Play className="h-3.5 w-3.5" /></IconBtn>
                  ) : null}
                  {!['COMPLETED', 'CANCELLED', 'FAILED'].includes(c.status) ? (
                    <IconBtn title="Cancelar" onClick={() => onAction(c.id, 'cancel')}><Ban className="h-3.5 w-3.5" /></IconBtn>
                  ) : null}
                  {c.status === 'DRAFT' ? (
                    <IconBtn title="Eliminar" onClick={() => onDelete(c.id)}><Trash2 className="h-3.5 w-3.5" /></IconBtn>
                  ) : null}
                </div>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

function IconBtn({ children, title, onClick }: { children: React.ReactNode; title: string; onClick: () => void }) {
  return (
    <button title={title} onClick={onClick} className="rounded p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700">
      {children}
    </button>
  )
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="block space-y-1">
      <span className="text-[11px] font-medium text-slate-600">{label}</span>
      {children}
    </label>
  )
}

function Summary({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between border-b border-slate-100 pb-1.5">
      <span className="text-[11px] text-slate-500">{label}</span>
      <span className="text-xs font-medium text-slate-900">{value}</span>
    </div>
  )
}

function CampaignWizard({ accounts, editing, onClose, onDone }: {
  accounts: Account[]
  editing: Campaign | null
  onClose: () => void
  onDone: () => void
}) {
  const { toast } = useToast()
  const [step, setStep] = useState(1)
  const [busy, setBusy] = useState(false)
  const [draftId, setDraftId] = useState<string | null>(editing?.id ?? null)
  const [templates, setTemplates] = useState<Array<{ id: string; name: string; language: string; status: string }>>([])
  const [preview, setPreview] = useState<{ total: number; eligible: number; excluded: number } | null>(null)

  const [form, setForm] = useState({
    name: editing?.name ?? '',
    objective: '',
    communicationType: 'GENERAL_INFO',
    channel: editing?.channel ?? 'WHATSAPP',
    accountId: '',
    audienceMode: 'ALL',
    contactIds: '',
    messageKind: 'SESSION',
    text: '',
    templateName: '',
    templateLanguage: 'es',
    schedule: 'now',
    scheduledAt: '',
  })

  const set = (patch: Partial<typeof form>) => setForm((prev) => ({ ...prev, ...patch }))

  const channelAccounts = accounts.filter((a) => {
    if (form.channel === 'WHATSAPP') return a.provider === 'WHATSAPP_CLOUD' || a.provider === 'WHATSAPP_SANDBOX'
    if (form.channel === 'INSTAGRAM') return a.provider === 'INSTAGRAM_DM'
    return a.provider === 'MESSENGER' || a.provider === 'FACEBOOK_PAGE'
  })

  const ensureDraft = async () => {
    if (draftId) return draftId
    const res = await fetch('/api/crm/campaigns', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: form.name || 'Borrador', channel: form.channel, communicationType: form.communicationType }),
    })
    if (!res.ok) throw new Error('No se pudo crear el borrador')
    const id = (await res.json()).data.id
    setDraftId(id)
    return id
  }

  const syncTemplates = async (accountId: string) => {
    const res = await fetch('/api/crm/campaigns/templates', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ accountId }),
    })
    if (res.ok) setTemplates((await res.json()).data ?? [])
    else toast({ title: 'No se pudieron sincronizar las plantillas', variant: 'destructive' })
  }

  const runPreview = async () => {
    try {
      const id = await ensureDraft()
      const res = await fetch(`/api/crm/campaigns/${id}/audience`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          filters: {
            mode: form.audienceMode,
            ...(form.audienceMode === 'CONTACTS' ? { contactIds: form.contactIds.split(',').map((s) => s.trim()).filter(Boolean) } : {}),
            logic: 'AND',
            conditions: [],
          },
        }),
      })
      if (res.ok) setPreview((await res.json()).data)
      else toast({ title: 'No se pudo previsualizar la audiencia', variant: 'destructive' })
    } catch {
      toast({ title: 'No se pudo previsualizar la audiencia', variant: 'destructive' })
    }
  }

  const confirm = async () => {
    setBusy(true)
    try {
      const id = await ensureDraft()
      await fetch(`/api/crm/campaigns/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: form.name,
          objective: form.objective,
          communicationType: form.communicationType,
          channel: form.channel,
          accountId: form.accountId || null,
          message: { kind: form.messageKind, text: form.text, templateName: form.templateName || null, templateLanguage: form.templateLanguage },
          filters: {
            mode: form.audienceMode,
            ...(form.audienceMode === 'CONTACTS' ? { contactIds: form.contactIds.split(',').map((s) => s.trim()).filter(Boolean) } : {}),
            logic: 'AND',
            conditions: [],
          },
          timezone: 'America/Bogota',
        }),
      })

      const res = await fetch(`/api/crm/campaigns/${id}/confirm`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ schedule: form.schedule, scheduledAt: form.schedule === 'scheduled' ? form.scheduledAt : null }),
      })
      if (!res.ok) {
        const body = await res.json().catch(() => ({}))
        toast({ title: body?.error || 'No se pudo confirmar la campaña', variant: 'destructive' })
        return
      }
      toast({ title: form.schedule === 'scheduled' ? 'Campaña programada' : 'Campaña iniciada' })
      onDone()
    } catch {
      toast({ title: 'No se pudo confirmar la campaña', variant: 'destructive' })
    } finally {
      setBusy(false)
    }
  }

  const steps = ['Información', 'Audiencia', 'Mensaje', 'Canal', 'Programación', 'Confirmación']

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4">
      <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-xl border border-slate-200 bg-white p-5 shadow-xl">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-base font-semibold text-slate-900">{editing ? 'Editar campaña' : 'Nueva campaña'}</h2>
          <button onClick={onClose} className="text-slate-400 hover:text-slate-700">✕</button>
        </div>

        <div className="mb-4 flex gap-1">
          {steps.map((label, index) => (
            <div key={label} className="flex-1">
              <div className={cn('h-1 rounded', index + 1 <= step ? 'bg-slate-900' : 'bg-slate-100')} />
              <div className="mt-1 text-[10px] text-slate-500">{index + 1}. {label}</div>
            </div>
          ))}
        </div>

        {step === 1 && (
          <div className="space-y-3">
            <Field label="Nombre de la campaña">
              <input value={form.name} onChange={(e) => set({ name: e.target.value })} className="h-8 w-full rounded-md border border-slate-200 px-2 text-[11px]" placeholder="Ej. Promoción de fin de mes" />
            </Field>
            <Field label="Objetivo">
              <input value={form.objective} onChange={(e) => set({ objective: e.target.value })} className="h-8 w-full rounded-md border border-slate-200 px-2 text-[11px]" placeholder="Generar cotizaciones" />
            </Field>
            <Field label="Tipo de comunicación">
              <select value={form.communicationType} onChange={(e) => set({ communicationType: e.target.value })} className="h-8 w-full rounded-md border border-slate-200 px-2 text-[11px]">
                <option value="GENERAL_INFO">Información general</option>
                <option value="IMPORTANT_NOTICE">Avisos importantes</option>
                <option value="PROMOTION">Promociones</option>
                <option value="NEWS">Novedades</option>
                <option value="REMINDER">Recordatorios</option>
                <option value="COMMERCIAL_FOLLOWUP">Seguimiento comercial</option>
                <option value="CUSTOMER_REACTIVATION">Reactivación de clientes</option>
              </select>
            </Field>
            <Field label="Canal de envío">
              <select value={form.channel} onChange={(e) => { set({ channel: e.target.value, accountId: '' }); setTemplates([]) }} className="h-8 w-full rounded-md border border-slate-200 px-2 text-[11px]">
                <option value="WHATSAPP">WhatsApp Business</option>
                <option value="INSTAGRAM">Instagram Direct</option>
                <option value="MESSENGER">Facebook Messenger</option>
              </select>
            </Field>
          </div>
        )}

        {step === 2 && (
          <div className="space-y-3">
            <Field label="Audiencia">
              <select value={form.audienceMode} onChange={(e) => set({ audienceMode: e.target.value })} className="h-8 w-full rounded-md border border-slate-200 px-2 text-[11px]">
                <option value="ALL">Todos los contactos elegibles</option>
                <option value="CONTACTS">Contactos específicos</option>
              </select>
            </Field>
            {form.audienceMode === 'CONTACTS' && (
              <Field label="IDs de contactos (separados por coma)">
                <textarea value={form.contactIds} onChange={(e) => set({ contactIds: e.target.value })} className="w-full rounded-md border border-slate-200 px-2 py-1.5 text-[11px]" rows={3} placeholder="cuid1, cuid2" />
              </Field>
            )}
            <Button size="sm" variant="outline" onClick={() => void runPreview()}>Ver vista previa</Button>
            {preview && (
              <div className="rounded-md border border-slate-200 p-3 text-[11px]">
                <div className="text-slate-600">Contactos encontrados: <b className="text-slate-900">{preview.total}</b></div>
                <div className="text-slate-600">Elegibles: <b className="text-slate-900">{preview.eligible}</b></div>
                <div className="text-slate-600">Excluidos: <b className="text-slate-900">{preview.excluded}</b></div>
              </div>
            )}
            <p className="text-[11px] text-slate-500">Se aplican reglas de consentimiento, supresión y elegibilidad por canal.</p>
          </div>
        )}

        {step === 3 && (
          <div className="space-y-3">
            {form.channel === 'WHATSAPP' && (
              <Field label="Tipo de mensaje">
                <select value={form.messageKind} onChange={(e) => set({ messageKind: e.target.value })} className="h-8 w-full rounded-md border border-slate-200 px-2 text-[11px]">
                  <option value="SESSION">Mensaje de sesión (ventana 24h)</option>
                  <option value="TEMPLATE">Plantilla aprobada (fuera de ventana)</option>
                </select>
              </Field>
            )}
            {form.messageKind === 'TEMPLATE' ? (
              <>
                <Field label="Plantilla">
                  <select value={form.templateName} onChange={(e) => set({ templateName: e.target.value })} className="h-8 w-full rounded-md border border-slate-200 px-2 text-[11px]">
                    <option value="">Seleccionar…</option>
                    {templates.filter((t) => t.status === 'APPROVED').map((t) => (
                      <option key={t.id} value={t.name}>{t.name} ({t.language})</option>
                    ))}
                  </select>
                </Field>
                <button onClick={() => form.accountId && syncTemplates(form.accountId)} className="text-[11px] text-slate-600 underline">Sincronizar plantillas</button>
              </>
            ) : (
              <Field label="Texto del mensaje">
                <textarea value={form.text} onChange={(e) => set({ text: e.target.value })} className="w-full rounded-md border border-slate-200 px-2 py-1.5 text-[11px]" rows={4} placeholder="Hola {{nombre}}, tenemos una novedad…" />
              </Field>
            )}
            <p className="text-[11px] text-slate-500">Variables: {'{{nombre}} {{apellido}} {{empresa}} {{telefono}} {{correo}} {{asesor}} {{ciudad}}'}</p>
          </div>
        )}

        {step === 4 && (
          <div className="space-y-3">
            <Field label="Cuenta de origen">
              <select value={form.accountId} onChange={(e) => { set({ accountId: e.target.value }); if (form.channel === 'WHATSAPP') syncTemplates(e.target.value) }} className="h-8 w-full rounded-md border border-slate-200 px-2 text-[11px]">
                <option value="">Seleccionar cuenta…</option>
                {channelAccounts.map((a) => (
                  <option key={a.id} value={a.id}>{a.name} ({a.provider})</option>
                ))}
              </select>
            </Field>
            {!channelAccounts.length && <p className="text-[11px] text-slate-500">No hay cuentas conectadas para este canal.</p>}
            {form.channel === 'WHATSAPP' && (
              <p className="text-[11px] text-slate-500">
                {form.messageKind === 'SESSION'
                  ? 'Los mensajes de sesión requieren una interacción reciente (ventana de 24h) o consentimiento.'
                  : 'Los mensajes por plantilla requieren una plantilla aprobada por Meta y consentimiento del destinatario.'}
              </p>
            )}
            {form.channel === 'INSTAGRAM' && (
              <p className="text-[11px] text-slate-500">Instagram solo permite mensajes individuales a destinatarios con interacción previa. No se habilita difusión masiva a seguidores.</p>
            )}
          </div>
        )}

        {step === 5 && (
          <div className="space-y-3">
            <Field label="Cuándo enviar">
              <select value={form.schedule} onChange={(e) => set({ schedule: e.target.value })} className="h-8 w-full rounded-md border border-slate-200 px-2 text-[11px]">
                <option value="now">Enviar inmediatamente</option>
                <option value="scheduled">Programar fecha y hora</option>
              </select>
            </Field>
            {form.schedule === 'scheduled' && (
              <Field label="Fecha y hora (local de la empresa)">
                <input type="datetime-local" value={form.scheduledAt} onChange={(e) => set({ scheduledAt: e.target.value })} className="h-8 w-full rounded-md border border-slate-200 px-2 text-[11px]" />
              </Field>
            )}
          </div>
        )}

        {step === 6 && (
          <div className="space-y-2.5">
            <Summary label="Nombre" value={form.name} />
            <Summary label="Canal" value={CHANNEL_LABELS[form.channel] ?? form.channel} />
            <Summary label="Cuenta de origen" value={channelAccounts.find((a) => a.id === form.accountId)?.name ?? '—'} />
            <Summary label="Destinatarios elegibles" value={preview ? String(preview.eligible) : 'Sin previsualizar'} />
            <Summary label="Envío" value={form.schedule === 'scheduled' ? `Programado: ${form.scheduledAt}` : 'Inmediato'} />
            <p className="text-[11px] text-slate-500">Al confirmar se congela la audiencia y se encola el envío.</p>
          </div>
        )}

        <div className="mt-5 flex items-center justify-between">
          <Button size="sm" variant="ghost" onClick={() => setStep((s) => Math.max(1, s - 1))} disabled={step === 1 || busy}>Atrás</Button>
          {step < 6 ? (
            <Button size="sm" onClick={() => setStep((s) => Math.min(6, s + 1))}>Siguiente</Button>
          ) : (
            <Button size="sm" onClick={() => void confirm()} disabled={busy}>{busy ? 'Confirmando…' : 'Confirmar campaña'}</Button>
          )}
        </div>
      </div>
    </div>
  )
}






