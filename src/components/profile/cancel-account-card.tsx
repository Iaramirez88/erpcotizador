'use client'

import { useState } from 'react'
import { signOut } from 'next-auth/react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { AlertTriangle, PauseCircle, Trash2 } from 'lucide-react'

type DeletionPreview = {
  email?: string
  isPersonalWorkspace?: boolean
  companyUserCount?: number
  deleteCompany?: boolean
  reason?: string
}

export function CancelAccountCard() {
  const [open, setOpen] = useState(false)
  const [busy, setBusy] = useState(false)
  const [preview, setPreview] = useState<DeletionPreview | null>(null)
  const [error, setError] = useState<string | null>(null)

  async function loadPreview() {
    setError(null)
    setBusy(true)
    try {
      const res = await fetch('/api/account/cancel', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'preview' }),
      })
      const json = (await res.json().catch(() => null)) as
        | { success?: boolean; preview?: DeletionPreview; error?: string }
        | null
      if (!res.ok || !json?.success) {
        setError(json?.error ?? 'No se pudo preparar la cancelación.')
        return
      }
      setPreview(json.preview ?? null)
    } catch {
      setError('Error de conexión. Intenta nuevamente.')
    } finally {
      setBusy(false)
    }
  }

  async function suspend() {
    if (!window.confirm('¿Suspender tu cuenta temporalmente? Podrás reactivarla contactando a soporte. No se borrará ningún dato.')) return
    setBusy(true)
    setError(null)
    try {
      const res = await fetch('/api/account/cancel', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'suspend' }),
      })
      const json = (await res.json().catch(() => null)) as { success?: boolean; error?: string } | null
      if (!res.ok || !json?.success) {
        setError(json?.error ?? 'No se pudo suspender la cuenta.')
        return
      }
      await signOut({ callbackUrl: '/auth/login' })
    } catch {
      setError('Error de conexión. Intenta nuevamente.')
      setBusy(false)
    }
  }

  async function deleteAccount() {
    if (!window.confirm('⚠️ Esta acción es irreversible. Se eliminarán tu cuenta y, según el caso, la información del espacio de trabajo. ¿Deseas continuar?')) return
    setBusy(true)
    setError(null)
    try {
      const res = await fetch('/api/account/cancel', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'delete' }),
      })
      const json = (await res.json().catch(() => null)) as { success?: boolean; error?: string } | null
      if (!res.ok || !json?.success) {
        setError(json?.error ?? 'No se pudo eliminar la cuenta.')
        setBusy(false)
        return
      }
      await signOut({ callbackUrl: '/auth/login' })
    } catch {
      setError('Error de conexión. Intenta nuevamente.')
      setBusy(false)
    }
  }

  return (
    <Card className="border-rose-200">
      <CardHeader className="py-3">
        <CardTitle className="flex items-center gap-2 text-base text-rose-700">
          <AlertTriangle className="h-4 w-4" />
          Zona de cancelación de cuenta
        </CardTitle>
      </CardHeader>
      <CardContent className="pt-0 space-y-3 text-sm">
        <div className="text-muted-foreground">
          Puedes suspender tu cuenta temporalmente sin perder datos, o cancelarla y eliminar tu información de forma definitiva.
        </div>

        <Button
          type="button"
          variant="destructive"
          onClick={() => {
            setOpen(true)
            setPreview(null)
            void loadPreview()
          }}
        >
          Cancelar cuenta
        </Button>

        <Dialog open={open} onOpenChange={(v) => (!busy ? setOpen(v) : null)}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Cancelar cuenta</DialogTitle>
              <DialogDescription>
                Elige cómo quieres proceder. Ambas opciones cierran tu sesión actual.
              </DialogDescription>
            </DialogHeader>

            <div className="space-y-3 text-sm">
              {preview?.reason ? (
                <div className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-slate-600">
                  {preview.reason}
                </div>
              ) : null}

              {error ? (
                <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-rose-700">{error}</div>
              ) : null}

              <div className="rounded-lg border border-amber-200 bg-amber-50/60 p-3">
                <div className="flex items-center gap-2 font-semibold text-amber-800">
                  <PauseCircle className="h-4 w-4" /> Suspender temporalmente
                </div>
                <p className="mt-1 text-xs text-amber-700">
                  Bloquea el acceso a tu cuenta conservando todos tus datos. Para reactivarla, contacta a soporte.
                </p>
              </div>

              <div className="rounded-lg border border-rose-200 bg-rose-50/60 p-3">
                <div className="flex items-center gap-2 font-semibold text-rose-800">
                  <Trash2 className="h-4 w-4" /> Cancelar y borrar definitivamente
                </div>
                <p className="mt-1 text-xs text-rose-700">
                  Elimina tu cuenta y, cuando aplique, la información del espacio de trabajo. Esta acción no se puede deshacer.
                </p>
              </div>
            </div>

            <DialogFooter className="flex-col gap-2 sm:flex-row">
              <Button type="button" variant="outline" disabled={busy} onClick={() => setOpen(false)}>
                Volver
              </Button>
              <Button type="button" variant="outline" disabled={busy} onClick={() => void suspend()}>
                {busy ? 'Procesando…' : 'Suspender temporalmente'}
              </Button>
              <Button type="button" variant="destructive" disabled={busy} onClick={() => void deleteAccount()}>
                {busy ? 'Procesando…' : 'Eliminar definitivamente'}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </CardContent>
    </Card>
  )
}
