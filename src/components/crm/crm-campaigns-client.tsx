'use client'

import { useCallback, useEffect, useState } from 'react'
import { toast } from 'sonner'
import {
  Ban,
  BarChart3,
  Copy,
  Megaphone,
  Pause,
  Play,
  Plus,
  RefreshCw,
} from 'lucide-react'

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

const STATUS_COLORS: Record<string, string> = {
  DRAFT: 'bg-slate-100 text-slate-700',
  IN_REVIEW: 'bg-amber-100 text-amber-700',
  SCHEDULED: 'bg-blue-100 text-blue-700',
  PREPARING: 'bg-violet-100 text-violet-700',
  SENDING: 'bg-emerald-100 text-emerald-700',
  PAUSED: 'bg-orange-100 text-orange-700',
  COMPLETED: 'bg-slate-200 text-slate-800',
  CANCELLED: 'bg-red-100 text-red-700',
  FAILED: 'bg-red-200 text-red-800',
}

export function CrmCampaignsClient() {
  const [tab, setTab] = useState<'dashboard' | 'list'>('dashboard')
  const [campaigns, setCampaigns] = useState<Campaign[]>([])
  const [stats, setStats] = useState<DashboardStats | null>(null)
  const [accounts, setAccounts] = useState<Account[]>([])
  const [wizardOpen, setWizardOpen] = useState(false)
  const [editing, setEditing] = useState<Campaign | null>(null)

  const load = useCallback(async () => {
    try {
      const [campaignsRes, statsRes, accountsRes] = await Promise.all([
        fetch('/api/crm/campaigns'),
        fetch('/api/crm/campaigns/dashboard'),
        fetch('/api/crm/campaigns/accounts'),
      ])
      if (campaignsRes.ok) setCampaigns((await campaignsRes.json()).data ?? [])
      if (statsRes.ok) setStats((await statsRes.json()).data ?? null)
      if (accountsRes.ok) setAccounts((await accountsRes.json()).data ?? [])
    } catch {
      toast.error('No se pudieron cargar las campañas')
    }
  }, [])

  useEffect(() => {
    load()
  }, [load])

  const act = async (id: string, action: 'pause' | 'resume' | 'cancel') => {
    const res = await fetch(`/api/crm/campaigns/${id}/status`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action }),
    })
    if (!res.ok) {
      const body = await res.json().catch(() => ({}))
      toast.error(body?.error || 'No se pudo actualizar la campaña')
      return
    }
    toast.success('Campaña actualizada')
    load()
  }

  const duplicate = async (id: string) => {
    const res = await fetch(`/api/crm/campaigns/${id}/duplicate`, { method: 'POST' })
    if (!res.ok) toast.error('No se pudo duplicar la campaña')
    else {
      toast.success('Campaña duplicada')
      load()
    }
  }

  const remove = async (id: string) => {
    const res = await fetch(`/api/crm/campaigns/${id}`, { method: 'DELETE' })
    if (!res.ok) toast.error('No se pudo eliminar la campaña')
    else {
      toast.success('Campaña eliminada')
      load()
    }
  }

  return (
    <div className="p-4 md:p-6 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold">Campañas y Difusión</h1>
          <p className="text-sm text-muted-foreground">Crea, programa y mide campañas de comunicación desde tu CRM.</p>
        </div>
        <div className="flex items-center gap-2">
          <button onClick={load} className="inline-flex items-center gap-1.5 rounded-md border px-3 py-2 text-sm hover:bg-muted">
            <RefreshCw className="h-4 w-4" /> Actualizar
          </button>
          <button
            onClick={() => { setEditing(null); setWizardOpen(true) }}
            className="inline-flex items-center gap-1.5 rounded-md bg-primary px-3 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90"
          >
            <Plus className="h-4 w-4" /> Crear campaña
          </button>
        </div>
      </div>

      <div className="flex gap-1 border-b">
        <button
          onClick={() => setTab('dashboard')}
          className={`px-4 py-2 text-sm ${tab === 'dashboard' ? 'border-b-2 border-primary font-medium' : 'text-muted-foreground'}`}
        >
          Dashboard
        </button>
        <button
          onClick={() => setTab('list')}
          className={`px-4 py-2 text-sm ${tab === 'list' ? 'border-b-2 border-primary font-medium' : 'text-muted-foreground'}`}
        >
          Campañas
        </button>
      </div>

      {tab === 'dashboard' ? (
        <Dashboard stats={stats} onNew={() => { setEditing(null); setWizardOpen(true) }} />
      ) : (
        <CampaignTable
          campaigns={campaigns}
          onEdit={(c) => { setEditing(c); setWizardOpen(true) }}
          onDuplicate={duplicate}
          onDelete={remove}
          onAction={act}
        />
      )}

      {wizardOpen && (
        <CampaignWizard
          accounts={accounts}
          editing={editing}
          onClose={() => { setWizardOpen(false); setEditing(null) }}
          onDone={() => { setWizardOpen(false); setEditing(null); load() }}
        />
      )}
    </div>
  )
}

function Dashboard({ stats, onNew }: { stats: DashboardStats | null; onNew: () => void }) {
  if (!stats) return <div className="text-sm text-muted-foreground">Cargando…</div>

  const deliveryRate = stats.delivered && stats.sent ? `${Math.round((stats.delivered / stats.sent) * 1000) / 10}%` : '—'
  const readRate = stats.read && stats.delivered ? `${Math.round((stats.read / stats.delivered) * 1000) / 10}%` : '—'
  const replyRate = stats.replied && stats.delivered ? `${Math.round((stats.replied / stats.delivered) * 1000) / 10}%` : '—'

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
    <div className="space-y-5">
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        {cards.map((card) => (
          <div key={card.label} className="rounded-lg border p-4">
            <div className="text-2xl font-semibold">{card.value}</div>
            <div className="text-xs text-muted-foreground">{card.label}</div>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-2 gap-3 md:grid-cols-3">
        <Metric label="Tasa de entrega" value={deliveryRate} />
        <Metric label="Tasa de lectura" value={readRate} />
        <Metric label="Tasa de respuesta" value={replyRate} />
      </div>

      <div className="rounded-lg border p-4">
        <h2 className="mb-3 text-sm font-medium">Mensajes por canal</h2>
        <div className="space-y-2">
          {stats.byChannel.length ? stats.byChannel.map((row) => (
            <div key={row.channel} className="flex items-center gap-2">
              <span className="w-32 text-sm">{CHANNEL_LABELS[row.channel] ?? row.channel}</span>
              <div className="h-2 flex-1 rounded bg-muted">
                <div className="h-2 rounded bg-primary" style={{ width: `${Math.min(100, (row.count / Math.max(1, stats.sent)) * 100)}%` }} />
              </div>
              <span className="text-sm text-muted-foreground">{row.count}</span>
            </div>
          )) : <p className="text-sm text-muted-foreground">Sin envíos registrados.</p>}
        </div>
      </div>

      <button onClick={onNew} className="inline-flex items-center gap-1.5 rounded-md bg-primary px-3 py-2 text-sm font-medium text-primary-foreground">
        <Plus className="h-4 w-4" /> Crear campaña
      </button>
    </div>
  )
}

function Metric({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-lg border p-4">
      <div className="text-lg font-semibold">{value}</div>
      <div className="text-xs text-muted-foreground">{label}</div>
    </div>
  )
}

function CampaignTable({ campaigns, onEdit, onDuplicate, onDelete, onAction }: {
  campaigns: Campaign[]
  onEdit: (c: Campaign) => void
  onDuplicate: (id: string) => void
  onDelete: (id: string) => void
  onAction: (id: string, action: 'pause' | 'resume' | 'cancel') => void
}) {
  if (!campaigns.length) {
    return <div className="rounded-lg border p-8 text-center text-sm text-muted-foreground">Aún no hay campañas. Crea la primera.</div>
  }

  return (
    <div className="overflow-x-auto rounded-lg border">
      <table className="w-full text-sm">
        <thead className="border-b bg-muted/40 text-left">
          <tr>
            <th className="px-3 py-2 font-medium">Nombre</th>
            <th className="px-3 py-2 font-medium">Canal</th>
            <th className="px-3 py-2 font-medium">Audiencia</th>
            <th className="px-3 py-2 font-medium">Estado</th>
            <th className="px-3 py-2 font-medium">Creada</th>
            <th className="px-3 py-2 font-medium">Acciones</th>
          </tr>
        </thead>
        <tbody>
          {campaigns.map((c) => (
            <tr key={c.id} className="border-b last:border-0">
              <td className="px-3 py-2 font-medium">{c.name}</td>
              <td className="px-3 py-2">{CHANNEL_LABELS[c.channel] ?? c.channel}</td>
              <td className="px-3 py-2">{c.audience?.eligibleContacts ?? c._count?.recipients ?? 0}</td>
              <td className="px-3 py-2">
                <span className={`rounded-full px-2 py-0.5 text-xs ${STATUS_COLORS[c.status] ?? ''}`}>{STATUS_LABELS[c.status] ?? c.status}</span>
              </td>
              <td className="px-3 py-2 text-muted-foreground">{new Date(c.createdAt).toLocaleDateString()}</td>
              <td className="px-3 py-2">
                <div className="flex items-center gap-1">
                  {c.status === 'DRAFT' || c.status === 'IN_REVIEW' ? (
                    <IconBtn title="Editar" onClick={() => onEdit(c)}><BarChart3 className="h-4 w-4" /></IconBtn>
                  ) : null}
                  <IconBtn title="Duplicar" onClick={() => onDuplicate(c.id)}><Copy className="h-4 w-4" /></IconBtn>
                  {c.status === 'SENDING' || c.status === 'SCHEDULED' ? (
                    <IconBtn title="Pausar" onClick={() => onAction(c.id, 'pause')}><Pause className="h-4 w-4" /></IconBtn>
                  ) : null}
                  {c.status === 'PAUSED' ? (
                    <IconBtn title="Reanudar" onClick={() => onAction(c.id, 'resume')}><Play className="h-4 w-4" /></IconBtn>
                  ) : null}
                  {!['COMPLETED', 'CANCELLED', 'FAILED'].includes(c.status) ? (
                    <IconBtn title="Cancelar" onClick={() => onAction(c.id, 'cancel')}><Ban className="h-4 w-4" /></IconBtn>
                  ) : null}
                  {c.status === 'DRAFT' ? (
                    <IconBtn title="Eliminar" onClick={() => onDelete(c.id)}><Megaphone className="h-4 w-4" /></IconBtn>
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
    <button title={title} onClick={onClick} className="rounded p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground">
      {children}
    </button>
  )
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="block space-y-1">
      <span className="text-sm font-medium">{label}</span>
      {children}
    </label>
  )
}

function CampaignWizard({ accounts, editing, onClose, onDone }: {
  accounts: Account[]
  editing: Campaign | null
  onClose: () => void
  onDone: () => void
}) {
  const [step, setStep] = useState(1)
  const [busy, setBusy] = useState(false)
  const [draftId, setDraftId] = useState<string | null>(editing?.id ?? null)
  const [templates, setTemplates] = useState<Array<{ id: string; name: string; language: string; status: string }>>([])
  const [preview, setPreview] = useState<{ total: number; eligible: number; excluded: number } | null>(null)

  const [form, setForm] = useState({
    name: editing?.name ?? '',
    description: '',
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
    else toast.error('No se pudieron sincronizar las plantillas')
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
      else toast.error('No se pudo previsualizar la audiencia')
    } catch {
      toast.error('No se pudo previsualizar la audiencia')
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
          description: form.description,
          objective: form.objective,
          communicationType: form.communicationType,
          channel: form.channel,
          accountId: form.accountId || null,
          message: {
            kind: form.messageKind,
            text: form.text,
            templateName: form.templateName || null,
            templateLanguage: form.templateLanguage,
          },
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
        toast.error(body?.error || 'No se pudo confirmar la campaña')
        return
      }
      toast.success(form.schedule === 'scheduled' ? 'Campaña programada' : 'Campaña iniciada')
      onDone()
    } catch {
      toast.error('No se pudo confirmar la campaña')
    } finally {
      setBusy(false)
    }
  }

  const steps = ['Información', 'Audiencia', 'Mensaje', 'Canal', 'Programación', 'Confirmación']

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
      <div className="w-full max-w-2xl max-h-[90vh] overflow-y-auto rounded-xl border bg-background p-5 shadow-xl">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-lg font-semibold">{editing ? 'Editar campaña' : 'Nueva campaña'}</h2>
          <button onClick={onClose} className="text-muted-foreground hover:text-foreground">✕</button>
        </div>

        <div className="mb-4 flex gap-1">
          {steps.map((label, index) => (
            <div key={label} className="flex-1">
              <div className={`h-1 rounded ${index + 1 <= step ? 'bg-primary' : 'bg-muted'}`} />
              <div className="mt-1 text-[11px] text-muted-foreground">{index + 1}. {label}</div>
            </div>
          ))}
        </div>

        {step === 1 && (
          <div className="space-y-3">
            <Field label="Nombre de la campaña">
              <input value={form.name} onChange={(e) => set({ name: e.target.value })} className="w-full rounded-md border px-3 py-2 text-sm" placeholder="Ej. Promoción de fin de mes" />
            </Field>
            <Field label="Objetivo">
              <input value={form.objective} onChange={(e) => set({ objective: e.target.value })} className="w-full rounded-md border px-3 py-2 text-sm" placeholder="Generar cotizaciones" />
            </Field>
            <Field label="Tipo de comunicación">
              <select value={form.communicationType} onChange={(e) => set({ communicationType: e.target.value })} className="w-full rounded-md border px-3 py-2 text-sm">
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
              <select value={form.channel} onChange={(e) => { set({ channel: e.target.value, accountId: '' }); setTemplates([]) }} className="w-full rounded-md border px-3 py-2 text-sm">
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
              <select value={form.audienceMode} onChange={(e) => set({ audienceMode: e.target.value })} className="w-full rounded-md border px-3 py-2 text-sm">
                <option value="ALL">Todos los contactos elegibles</option>
                <option value="CONTACTS">Contactos específicos</option>
              </select>
            </Field>
            {form.audienceMode === 'CONTACTS' && (
              <Field label="IDs de contactos (separados por coma)">
                <textarea value={form.contactIds} onChange={(e) => set({ contactIds: e.target.value })} className="w-full rounded-md border px-3 py-2 text-sm" rows={3} placeholder="cuid1, cuid2" />
              </Field>
            )}
            <button onClick={runPreview} className="rounded-md border px-3 py-2 text-sm hover:bg-muted">Ver vista previa</button>
            {preview && (
              <div className="rounded-md border p-3 text-sm space-y-1">
                <div>Contactos encontrados: <b>{preview.total}</b></div>
                <div>Elegibles: <b>{preview.eligible}</b></div>
                <div>Excluidos: <b>{preview.excluded}</b></div>
              </div>
            )}
            <p className="text-xs text-muted-foreground">Se aplican reglas de consentimiento, supresión y elegibilidad por canal.</p>
          </div>
        )}

        {step === 3 && (
          <div className="space-y-3">
            {form.channel === 'WHATSAPP' && (
              <Field label="Tipo de mensaje">
                <select value={form.messageKind} onChange={(e) => set({ messageKind: e.target.value })} className="w-full rounded-md border px-3 py-2 text-sm">
                  <option value="SESSION">Mensaje de sesión (ventana 24h)</option>
                  <option value="TEMPLATE">Plantilla aprobada (fuera de ventana)</option>
                </select>
              </Field>
            )}
            {form.messageKind === 'TEMPLATE' ? (
              <>
                <Field label="Plantilla">
                  <select value={form.templateName} onChange={(e) => set({ templateName: e.target.value })} className="w-full rounded-md border px-3 py-2 text-sm">
                    <option value="">Seleccionar…</option>
                    {templates.filter((t) => t.status === 'APPROVED').map((t) => (
                      <option key={t.id} value={t.name}>{t.name} ({t.language})</option>
                    ))}
                  </select>
                </Field>
                <button onClick={() => form.accountId && syncTemplates(form.accountId)} className="text-xs text-primary underline">Sincronizar plantillas</button>
              </>
            ) : (
              <Field label="Texto del mensaje">
                <textarea value={form.text} onChange={(e) => set({ text: e.target.value })} className="w-full rounded-md border px-3 py-2 text-sm" rows={4} placeholder="Hola {{nombre}}, tenemos una novedad…" />
              </Field>
            )}
            <p className="text-xs text-muted-foreground">Variables: {'{{nombre}} {{apellido}} {{empresa}} {{telefono}} {{correo}} {{asesor}} {{ciudad}}'}</p>
          </div>
        )}

        {step === 4 && (
          <div className="space-y-3">
            <Field label="Cuenta de origen">
              <select value={form.accountId} onChange={(e) => { set({ accountId: e.target.value }); if (form.channel === 'WHATSAPP') syncTemplates(e.target.value) }} className="w-full rounded-md border px-3 py-2 text-sm">
                <option value="">Seleccionar cuenta…</option>
                {channelAccounts.map((a) => (
                  <option key={a.id} value={a.id}>{a.name} ({a.provider})</option>
                ))}
              </select>
            </Field>
            {!channelAccounts.length && <p className="text-xs text-muted-foreground">No hay cuentas conectadas para este canal.</p>}
            {form.channel === 'WHATSAPP' && (
              <p className="text-xs text-muted-foreground">
                {form.messageKind === 'SESSION'
                  ? 'Los mensajes de sesión requieren una interacción reciente (ventana de 24h) o consentimiento.'
                  : 'Los mensajes por plantilla requieren una plantilla aprobada por Meta y consentimiento del destinatario.'}
              </p>
            )}
            {form.channel === 'INSTAGRAM' && (
              <p className="text-xs text-muted-foreground">Instagram solo permite mensajes individuales a destinatarios con interacción previa. No se habilita difusión masiva a seguidores.</p>
            )}
          </div>
        )}

        {step === 5 && (
          <div className="space-y-3">
            <Field label="Cuándo enviar">
              <select value={form.schedule} onChange={(e) => set({ schedule: e.target.value })} className="w-full rounded-md border px-3 py-2 text-sm">
                <option value="now">Enviar inmediatamente</option>
                <option value="scheduled">Programar fecha y hora</option>
              </select>
            </Field>
            {form.schedule === 'scheduled' && (
              <Field label="Fecha y hora (local de la empresa)">
                <input type="datetime-local" value={form.scheduledAt} onChange={(e) => set({ scheduledAt: e.target.value })} className="w-full rounded-md border px-3 py-2 text-sm" />
              </Field>
            )}
          </div>
        )}

        {step === 6 && (
          <div className="space-y-3 text-sm">
            <Summary label="Nombre" value={form.name} />
            <Summary label="Canal" value={CHANNEL_LABELS[form.channel] ?? form.channel} />
            <Summary label="Cuenta de origen" value={channelAccounts.find((a) => a.id === form.accountId)?.name ?? '—'} />
            <Summary label="Destinatarios elegibles" value={preview ? String(preview.eligible) : 'Sin previsualizar'} />
            <Summary label="Envío" value={form.schedule === 'scheduled' ? `Programado: ${form.scheduledAt}` : 'Inmediato'} />
            <p className="text-xs text-muted-foreground">Al confirmar se congela la audiencia y se encola el envío.</p>
          </div>
        )}

        <div className="mt-5 flex items-center justify-between">
          <button onClick={() => setStep((s) => Math.max(1, s - 1))} disabled={step === 1 || busy} className="rounded-md border px-3 py-2 text-sm disabled:opacity-50">
            Atrás
          </button>
          {step < 6 ? (
            <button onClick={() => setStep((s) => Math.min(6, s + 1))} className="rounded-md bg-primary px-3 py-2 text-sm font-medium text-primary-foreground">
              Siguiente
            </button>
          ) : (
            <button onClick={confirm} disabled={busy} className="rounded-md bg-primary px-3 py-2 text-sm font-medium text-primary-foreground disabled:opacity-50">
              {busy ? 'Confirmando…' : 'Confirmar campaña'}
            </button>
          )}
        </div>
      </div>
    </div>
  )
}

function Summary({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between border-b pb-1">
      <span className="text-muted-foreground">{label}</span>
      <span className="font-medium">{value}</span>
    </div>
  )
}






