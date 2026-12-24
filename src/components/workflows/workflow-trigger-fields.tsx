'use client'

import { useEffect, useState, useSyncExternalStore } from 'react'
import { Check, Copy } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Switch } from '@/components/ui/switch'
import { Textarea } from '@/components/ui/textarea'
import { TRIGGER_METHODS } from '@/lib/workflows/catalog-ui'
import type {
  WorkflowTriggerAuth,
  WorkflowTriggerCapture,
  WorkflowTriggerConfig,
  WorkflowTriggerResponse,
} from '@/lib/workflows'
import type { WorkflowTriggerKind } from '@prisma/client'

const TRIGGER_KIND_OPTIONS: Array<{ value: WorkflowTriggerKind; label: string }> = [
  { value: 'WEBHOOK', label: 'Webhook (URL pública)' },
  { value: 'CRON', label: 'Programado (cron)' },
  { value: 'MANUAL', label: 'Manual' },
  { value: 'EVENT', label: 'Evento interno' },
]

const AUTH_MODE_OPTIONS: Array<{ value: WorkflowTriggerAuth['mode']; label: string }> = [
  { value: 'token', label: 'Token en la URL (por defecto)' },
  { value: 'header', label: 'Secreto en cabecera (API key)' },
  { value: 'hmac', label: 'Firma HMAC (secreto compartido)' },
]

const DEFAULT_TIMEZONE = 'America/Bogota'

function formatHeaders(headers: Record<string, string> | null | undefined): string {
  if (!headers || Object.keys(headers).length === 0) return ''
  return JSON.stringify(headers, null, 2)
}

function TriggerResponseHeadersField({
  value,
  onChange,
}: {
  value: Record<string, string> | null | undefined
  onChange: (next: Record<string, string> | null) => void
}) {
  const [text, setText] = useState(() => formatHeaders(value))
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    const external = value && Object.keys(value).length ? JSON.stringify(value) : ''
    let current = ''
    try {
      const parsed = text.trim() ? JSON.parse(text) : null
      current =
        parsed && typeof parsed === 'object' && !Array.isArray(parsed) && Object.keys(parsed).length
          ? JSON.stringify(parsed)
          : ''
    } catch {
      current = text
    }
    if (external !== current) {
      setText(value ? JSON.stringify(value, null, 2) : '')
      setError(null)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value])

  function handleChange(next: string) {
    setText(next)
    if (!next.trim()) {
      setError(null)
      onChange(null)
      return
    }
    try {
      const parsed = JSON.parse(next)
      if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
        setError('Debe ser un objeto JSON (cabecera: valor).')
        return
      }
      const record: Record<string, string> = {}
      for (const [key, item] of Object.entries(parsed as Record<string, unknown>)) {
        if (key) record[key] = String(item ?? '')
      }
      setError(null)
      onChange(record)
    } catch {
      setError('JSON inválido.')
    }
  }

  return (
    <div className="grid gap-1.5">
      <Label>Cabeceras de respuesta (JSON, opcional)</Label>
      <Textarea
        value={text}
        onChange={(event) => handleChange(event.target.value)}
        rows={3}
        className="rounded-2xl font-mono text-xs"
        placeholder='{"X-Mi-Cabecera": "valor"}'
      />
      {error ? <p className="text-[11px] text-rose-600">{error}</p> : null}
    </div>
  )
}

function CopyableUrl({ url, label }: { url: string; label: string }) {
  const [copied, setCopied] = useState(false)

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(url)
      setCopied(true)
      window.setTimeout(() => setCopied(false), 1800)
    } catch {
      setCopied(false)
    }
  }

  return (
    <div className="grid gap-1.5">
      <Label>{label}</Label>
      <div className="flex items-center gap-2">
        <Input readOnly value={url} className="h-10 flex-1 rounded-xl bg-white font-mono text-[11px]" />
        <Button type="button" variant="outline" className="h-10 rounded-xl" onClick={() => void handleCopy()}>
          {copied ? <Check className="mr-2 h-4 w-4" /> : <Copy className="mr-2 h-4 w-4" />}
          {copied ? 'Copiada' : 'Copiar'}
        </Button>
      </div>
    </div>
  )
}

export function WorkflowTriggerFields({
  trigger,
  onChange,
  webhookToken,
  webhookTestToken,
  showKind = true,
}: {
  trigger: WorkflowTriggerConfig
  onChange: (next: WorkflowTriggerConfig) => void
  webhookToken?: string | null
  webhookTestToken?: string | null
  showKind?: boolean
}) {
  const origin = useSyncExternalStore(
    () => () => {},
    () => window.location.origin,
    () => '',
  )
  const webhookUrl = webhookToken ? `${origin}/api/workflows/webhook/${webhookToken}` : ''
  const testUrl = webhookTestToken ? `${origin}/api/workflows/webhook/${webhookTestToken}` : ''
  const auth: WorkflowTriggerAuth = trigger.auth ?? {
    mode: 'token',
    headerName: null,
    secret: null,
    algorithm: null,
  }
  const response: WorkflowTriggerResponse = trigger.response ?? {
    status: null,
    headers: null,
    bodyTemplate: null,
  }
  const capture: WorkflowTriggerCapture = trigger.capture ?? { headers: true, query: true }

  function patch(next: Partial<WorkflowTriggerConfig>) {
    onChange({ ...trigger, ...next })
  }

  function patchAuth(next: Partial<WorkflowTriggerAuth>) {
    patch({ auth: { ...auth, ...next } })
  }

  function patchCapture(next: Partial<WorkflowTriggerCapture>) {
    patch({ capture: { ...capture, ...next } })
  }

  function patchResponse(next: Partial<WorkflowTriggerResponse>) {
    patch({ response: { ...response, ...next } })
  }

  return (
    <div className="grid gap-3">
      {showKind ? (
        <div className="grid gap-1.5">
          <Label>Tipo de disparador</Label>
          <Select
            value={trigger.kind}
            onValueChange={(value) => patch({ kind: value as WorkflowTriggerKind })}
          >
            <SelectTrigger className="h-11 rounded-xl bg-white">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {TRIGGER_KIND_OPTIONS.map((option) => (
                <SelectItem key={option.value} value={option.value}>
                  {option.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      ) : null}

      {trigger.kind === 'CRON' ? (
        <div className="grid gap-3 md:grid-cols-2">
          <div className="grid gap-1.5">
            <Label>Expresión cron</Label>
            <Input
              value={trigger.cronExpression ?? ''}
              onChange={(event) => patch({ cronExpression: event.target.value })}
              className="h-11 rounded-xl bg-white font-mono text-xs"
              placeholder="*/15 * * * *"
            />
            <p className="text-[11px] text-slate-500">5 campos: minuto hora día mes día-semana.</p>
          </div>
          <div className="grid gap-1.5">
            <Label>Zona horaria</Label>
            <Input
              value={trigger.timezone ?? ''}
              onChange={(event) => patch({ timezone: event.target.value })}
              className="h-11 rounded-xl bg-white font-mono text-xs"
              placeholder={DEFAULT_TIMEZONE}
            />
            <p className="text-[11px] text-slate-500">Código IANA (por defecto {DEFAULT_TIMEZONE}).</p>
          </div>
        </div>
      ) : null}

      {trigger.kind === 'EVENT' ? (
        <div className="grid gap-1.5">
          <Label>Nombre del evento</Label>
          <Input
            value={trigger.eventName ?? ''}
            onChange={(event) => patch({ eventName: event.target.value })}
            className="h-11 rounded-xl bg-white font-mono text-xs"
            placeholder="campaign.created"
          />
          <p className="text-[11px] text-slate-500">
            Evento interno que dispara el workflow (p. ej. eventos de campañas).
          </p>
        </div>
      ) : null}

      {trigger.kind === 'MANUAL' ? (
        <p className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-600">
          Se ejecuta manualmente desde el botón «Ejecutar».
        </p>
      ) : null}

      {trigger.kind === 'WEBHOOK' ? (
        <div className="grid gap-3">
          {webhookUrl ? <CopyableUrl url={webhookUrl} label="URL pública (producción)" /> : null}
          {testUrl ? <CopyableUrl url={testUrl} label="URL de pruebas (ejecuta el borrador)" /> : null}

          <div className="grid gap-3 md:grid-cols-2">
            <div className="grid gap-1.5">
              <Label>Método HTTP</Label>
              <Select value={trigger.method ?? 'POST'} onValueChange={(value) => patch({ method: value })}>
                <SelectTrigger className="h-10 rounded-xl bg-white">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {TRIGGER_METHODS.map((method) => (
                    <SelectItem key={method} value={method}>
                      {method}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="grid gap-1.5">
              <Label>Autenticación</Label>
              <Select
                value={auth.mode}
                onValueChange={(value) => patchAuth({ mode: value as WorkflowTriggerAuth['mode'] })}
              >
                <SelectTrigger className="h-10 rounded-xl bg-white">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {AUTH_MODE_OPTIONS.map((option) => (
                    <SelectItem key={option.value} value={option.value}>
                      {option.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          {auth.mode === 'token' ? (
            <p className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-[11px] text-slate-500">
              La solicitud se autentica con el token de la URL. Los headers, query, IP y método se
              registran siempre (redactados) en el historial de solicitudes.
            </p>
          ) : null}

          {auth.mode === 'header' ? (
            <div className="grid gap-3 rounded-2xl border border-slate-200 bg-slate-50/70 p-3 md:grid-cols-2">
              <div className="grid gap-1.5">
                <Label>Cabecera esperada</Label>
                <Input
                  value={auth.headerName ?? ''}
                  onChange={(event) => patchAuth({ headerName: event.target.value })}
                  className="h-10 rounded-xl bg-white font-mono text-xs"
                  placeholder="x-api-key"
                />
              </div>
              <div className="grid gap-1.5">
                <Label>Secreto esperado</Label>
                <Input
                  type="password"
                  value={auth.secret ?? ''}
                  onChange={(event) => patchAuth({ secret: event.target.value })}
                  className="h-10 rounded-xl bg-white font-mono text-xs"
                  placeholder={auth.secretSet ? '•••••• (guardado)' : 'Valor de la cabecera'}
                />
              </div>
              <p className="text-[11px] text-slate-500 md:col-span-2">
                {auth.secretSet
                  ? 'Hay un secreto guardado. Déjalo como está para conservarlo o escríbelo de nuevo para cambiarlo.'
                  : 'El servidor compara la cabecera con el secreto en tiempo constante; si no coincide responde 401.'}
              </p>
            </div>
          ) : null}

          {auth.mode === 'hmac' ? (
            <div className="grid gap-3 rounded-2xl border border-slate-200 bg-slate-50/70 p-3 md:grid-cols-2">
              <div className="grid gap-1.5">
                <Label>Cabecera de firma</Label>
                <Input
                  value={auth.headerName ?? ''}
                  onChange={(event) => patchAuth({ headerName: event.target.value })}
                  className="h-10 rounded-xl bg-white font-mono text-xs"
                  placeholder="x-signature"
                />
              </div>
              <div className="grid gap-1.5">
                <Label>Algoritmo</Label>
                <Select value={auth.algorithm ?? 'sha256'} onValueChange={(value) => patchAuth({ algorithm: value })}>
                  <SelectTrigger className="h-10 rounded-xl bg-white">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="sha256">HMAC-SHA256</SelectItem>
                    <SelectItem value="sha512">HMAC-SHA512</SelectItem>
                    <SelectItem value="sha1">HMAC-SHA1</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="grid gap-1.5 md:col-span-2">
                <Label>Secreto compartido</Label>
                <Input
                  type="password"
                  value={auth.secret ?? ''}
                  onChange={(event) => patchAuth({ secret: event.target.value })}
                  className="h-10 rounded-xl bg-white font-mono text-xs"
                  placeholder={auth.secretSet ? '•••••• (guardado)' : 'Secreto para firmar el cuerpo'}
                />
                <p className="text-[11px] text-slate-500">
                  {auth.secretSet
                    ? 'Hay un secreto guardado. Déjalo como está para conservarlo o escríbelo de nuevo para cambiarlo.'
                    : 'El servidor valida la firma HMAC del cuerpo crudo con comparación en tiempo constante.'}
                </p>
              </div>
            </div>
          ) : null}

          <div className="grid gap-2 rounded-2xl border border-slate-200 bg-white p-3">
            <p className="text-xs font-semibold text-slate-700">Datos externos en la ejecución</p>
            <div className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5">
              <div>
                <p className="text-xs font-medium text-slate-700">Capturar cabeceras</p>
                <p className="text-[11px] text-slate-500">Expone {'{{trigger.headers}}'} al flujo.</p>
              </div>
              <Switch checked={capture.headers} onCheckedChange={(value) => patchCapture({ headers: value })} />
            </div>
            <div className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5">
              <div>
                <p className="text-xs font-medium text-slate-700">Capturar query params</p>
                <p className="text-[11px] text-slate-500">Expone {'{{trigger.query}}'} al flujo.</p>
              </div>
              <Switch checked={capture.query} onCheckedChange={(value) => patchCapture({ query: value })} />
            </div>
          </div>

          <div className="grid gap-3 rounded-2xl border border-slate-200 bg-white p-3">
            <p className="text-xs font-semibold text-slate-700">Respuesta HTTP del webhook</p>
            <div className="grid gap-3 md:grid-cols-2">
              <div className="grid gap-1.5">
                <Label>Estado HTTP</Label>
                <Input
                  type="number"
                  min={200}
                  max={599}
                  value={response.status ?? ''}
                  onChange={(event) => {
                    const raw = event.target.value.trim()
                    patchResponse({ status: raw ? Number(raw) : null })
                  }}
                  className="h-10 rounded-xl bg-white"
                  placeholder="202"
                />
              </div>
              <div className="grid gap-1.5">
                <Label>Plantilla del cuerpo</Label>
                <Input
                  value={response.bodyTemplate ?? ''}
                  onChange={(event) => patchResponse({ bodyTemplate: event.target.value || null })}
                  className="h-10 rounded-xl bg-white font-mono text-xs"
                  placeholder='{"success":true,"runId":"{{runId}}"}'
                />
              </div>
            </div>
            <p className="text-[11px] text-slate-500">
              Admite {'{{runId}}'} y campos del payload, p. ej. {'{{pedidoId}}'}. Sin configurar responde 202
              con {'{ success, runId }'}.
            </p>
            <TriggerResponseHeadersField
              value={response.headers}
              onChange={(next) => patchResponse({ headers: next })}
            />
          </div>
        </div>
      ) : null}
    </div>
  )
}
