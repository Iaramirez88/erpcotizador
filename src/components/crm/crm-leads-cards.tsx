'use client'

import { Building2, Eye, Mail, Pencil, Phone, Trash2 } from 'lucide-react'
import { DropdownMenuItem, DropdownMenuSeparator } from '@/components/ui/dropdown-menu'
import { RowActionsMenu } from '@/components/ui/row-actions-menu'
import { cn } from '@/lib/utils'
import { CrmLeadsScoreBadge } from '@/components/crm/crm-leads-score-badge'
import {
  LIFECYCLE_LABELS,
  LIFECYCLE_STYLES,
  formatRelativeDate,
  type CrmLeadRow,
} from '@/components/crm/crm-leads-types'

function cardGridClass(columns: number) {
  switch (columns) {
    case 1:
      return 'grid-cols-1'
    case 2:
      return 'grid-cols-1 sm:grid-cols-2'
    case 4:
      return 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4'
    case 5:
      return 'grid-cols-1 sm:grid-cols-2 md:grid-cols-3 xl:grid-cols-5'
    default:
      return 'grid-cols-1 sm:grid-cols-2 xl:grid-cols-3'
  }
}

export function CrmLeadsCards({
  leads,
  loading,
  selectedId,
  selectedIds,
  onSelect,
  onToggleSelect,
  onEdit,
  onDelete,
  columns = 3,
  height = 210,
}: {
  leads: CrmLeadRow[]
  loading: boolean
  selectedId: string | null
  selectedIds: Set<string>
  onSelect: (lead: CrmLeadRow) => void
  onToggleSelect: (leadId: string) => void
  onEdit: (lead: CrmLeadRow) => void
  onDelete: (lead: CrmLeadRow) => void
  columns?: number
  height?: number
}) {
  if (loading) {
    return (
      <div className={`grid gap-3 ${cardGridClass(columns)}`}>
        {Array.from({ length: 6 }).map((_, index) => (
          <div key={index} className="animate-pulse rounded-xl border border-slate-100 bg-slate-50" style={{ minHeight: height }} />
        ))}
      </div>
    )
  }

  if (!leads.length) {
    return (
      <div className="rounded-xl border border-dashed border-slate-200 bg-white px-6 py-12 text-center">
        <p className="text-sm font-medium text-slate-700">No hay leads con estos filtros</p>
        <p className="mt-1 text-xs text-slate-500">
          Ajusta la búsqueda o revisa otra vista. Los leads capturados sin regla de asignación aparecen en “Sin
          gestionar”.
        </p>
      </div>
    )
  }

  return (
    <div className={`grid gap-3 ${cardGridClass(columns)}`}>
      {leads.map((lead) => {
        const sourceLabel = lead.originLabel || lead.sourceLabel || lead.source
        const email = lead.contact?.email || lead.email
        const phone = lead.contact?.celular || lead.contact?.telefono || lead.celular || lead.telefono

        return (
          <div
            key={lead.id}
            style={{ minHeight: height }}
            className={cn(
              'group rounded-xl border bg-white p-4 text-left shadow-sm transition',
              selectedId === lead.id
                ? 'border-sky-300 ring-1 ring-sky-200'
                : 'border-slate-200 hover:border-slate-300'
            )}
          >
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <div className="truncate text-sm font-semibold text-slate-900">{lead.nombre}</div>
                <div className="mt-0.5 flex items-center gap-1 truncate text-[11px] text-slate-500">
                  <Building2 className="h-3 w-3 shrink-0" />
                  {lead.empresaNombre || '—'}
                </div>
              </div>
              <div className="flex shrink-0 items-center gap-2">
                <input
                  type="checkbox"
                  checked={selectedIds.has(lead.id)}
                  onChange={() => onToggleSelect(lead.id)}
                  className="h-3.5 w-3.5 rounded border-slate-300"
                  aria-label={`Seleccionar ${lead.nombre}`}
                />
                <CrmLeadsScoreBadge score={lead.score} band={lead.scoreBand} />
                <RowActionsMenu label={lead.nombre} align="end" className="h-7 w-7">
                  <DropdownMenuItem className="gap-2" onSelect={() => onSelect(lead)}>
                    <Eye className="h-3.5 w-3.5" /> Ver detalle
                  </DropdownMenuItem>
                  <DropdownMenuItem className="gap-2" onSelect={() => onEdit(lead)}>
                    <Pencil className="h-3.5 w-3.5" /> Editar
                  </DropdownMenuItem>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem className="gap-2 text-rose-600 focus:text-rose-600" onSelect={() => onDelete(lead)}>
                    <Trash2 className="h-3.5 w-3.5" /> Eliminar
                  </DropdownMenuItem>
                </RowActionsMenu>
              </div>
            </div>

            <div className="mt-2 space-y-1 text-[11px] text-slate-600">
              {email ? (
                <div className="flex items-center gap-1 truncate">
                  <Mail className="h-3 w-3 shrink-0 text-slate-400" />
                  <span className="truncate">{email}</span>
                </div>
              ) : null}
              {phone ? (
                <div className="flex items-center gap-1 truncate">
                  <Phone className="h-3 w-3 shrink-0 text-slate-400" />
                  <span className="truncate">{phone}</span>
                </div>
              ) : null}
            </div>

            <div className="mt-3 flex flex-wrap items-center gap-1.5">
              <span
                className={cn(
                  'inline-flex rounded-full border px-2 py-0.5 text-[10px] font-semibold',
                  LIFECYCLE_STYLES[lead.lifecycleStatus]
                )}
              >
                {LIFECYCLE_LABELS[lead.lifecycleStatus]}
              </span>
              {sourceLabel ? (
                <span className="inline-flex rounded-full border bg-slate-50 px-2 py-0.5 text-[10px] font-medium text-slate-600">
                  {sourceLabel}
                </span>
              ) : null}
            </div>

            <div className="mt-3 flex items-center justify-between border-t border-slate-100 pt-2.5">
              <span className="truncate text-[11px] text-slate-500">
                {lead.ownerUser ? lead.ownerUser.name || lead.ownerUser.email : 'Sin responsable'}
              </span>
              <span className="ml-2 shrink-0 text-[11px] text-slate-400">{formatRelativeDate(lead.createdAt)}</span>
            </div>
          </div>
        )
      })}
    </div>
  )
}
