'use client'

import { cn } from '@/lib/utils'

export type FunnelStageDatum = {
  key: string
  label: string
  color?: string | null
  kind?: string | null
  count: number
}

function hexToRgba(hex: string | null | undefined, alpha: number): string {
  const value = (hex ?? '#64748b').trim()
  const normalized = value.startsWith('#') ? value.slice(1) : value
  if (!/^[0-9a-fA-F]{6}$/.test(normalized)) return `rgba(100,116,139,${alpha})`
  const r = Number.parseInt(normalized.slice(0, 2), 16)
  const g = Number.parseInt(normalized.slice(2, 4), 16)
  const b = Number.parseInt(normalized.slice(4, 6), 16)
  return `rgba(${r},${g},${b},${alpha})`
}

export function CrmFunnelChart({
  stages,
  total,
  height = 420,
  onStageClick,
}: {
  stages: FunnelStageDatum[]
  total?: number
  height?: number
  onStageClick?: (stage: FunnelStageDatum) => void
}) {
  const topCount = stages[0]?.count ?? 0
  const max = Math.max(total ?? 0, topCount, 1)

  return (
    <div className="w-full space-y-1.5" style={{ minHeight: height }}>
      {stages.length ? (
        stages.map((stage, index) => {
          // Anchura decreciente en forma de embudo (más ancho arriba).
          const barWidthPct = Math.max(14, 100 - index * 7)
          const sharePct = max ? Math.round((stage.count / max) * 100) : 0
          const conversionPct = topCount ? Math.round((stage.count / topCount) * 100) : 0

          return (
            <div key={stage.key} className="flex items-center gap-3">
              <div className="w-20 shrink-0 text-right text-xs font-medium text-slate-500 sm:w-24">{conversionPct}%</div>
              <div className="flex flex-1 items-center justify-center">
                <button
                  type="button"
                  onClick={() => onStageClick?.(stage)}
                  title={onStageClick ? `Ver leads de “${stage.label}”` : undefined}
                  className={cn(
                    'relative flex h-11 items-center justify-center rounded-md text-center shadow-sm transition-all',
                    onStageClick ? 'cursor-pointer hover:brightness-110 focus:outline-none focus:ring-2 focus:ring-sky-400 focus:ring-offset-1' : 'cursor-default'
                  )}
                  style={{
                    width: `${barWidthPct}%`,
                    background: `linear-gradient(90deg, ${hexToRgba(stage.color, 0.95)}, ${hexToRgba(stage.color, 0.78)})`,
                  }}
                >
                  <span className="pointer-events-none absolute inset-x-0 top-1/2 -translate-y-1/2 truncate px-2 text-[13px] font-semibold text-white drop-shadow-sm">
                    {stage.label}
                    <span className="ml-1.5 rounded-full bg-white/20 px-1.5 py-0.5 text-[11px] font-bold tabular-nums">{stage.count}</span>
                  </span>
                </button>
              </div>
              <div className="w-20 shrink-0 text-xs font-semibold tabular-nums text-slate-600 sm:w-24">{sharePct}%</div>
            </div>
          )
        })
      ) : (
        <div className="flex items-center justify-center rounded-2xl border border-dashed border-slate-200 py-16 text-sm text-slate-500">Sin etapas configuradas.</div>
      )}
    </div>
  )
}
