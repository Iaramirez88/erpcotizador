'use client'

import { useMemo, useState } from 'react'
import { Search } from 'lucide-react'
import { Input } from '@/components/ui/input'
import type { WorkflowNode } from '@/lib/workflows'
import type { OperationCategoryNode } from '@/lib/workflows/catalog-ui'

type VariableEntry = {
  token: string
  group: string
  hint?: string
  preview?: string
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value)
}

function walk(value: unknown, segments: string[]): unknown {
  let current: unknown = value
  for (const segment of segments) {
    if (!isRecord(current)) return undefined
    current = current[segment]
  }
  return current
}

function resolveSample(sample: unknown, key: string): unknown {
  if (!isRecord(sample)) return undefined
  const segments = key.split('.')
  const direct = walk(sample, segments)
  if (direct !== undefined) return direct
  // Alias plano v1: vars → steps → trigger.body → trigger.query → trigger.headers (D3).
  for (const root of ['vars', 'steps']) {
    const found = walk(sample[root], segments)
    if (found !== undefined) return found
  }
  const trigger = isRecord(sample.trigger) ? sample.trigger : null
  for (const part of ['body', 'query', 'headers']) {
    const found = walk(trigger?.[part], segments)
    if (found !== undefined) return found
  }
  return undefined
}

function previewValue(value: unknown): string {
  if (value === null || value === undefined) return '—'
  if (typeof value === 'string') return value.length > 48 ? `${value.slice(0, 48)}…` : value || '""'
  if (typeof value === 'number' || typeof value === 'boolean') return String(value)
  try {
    const serialized = JSON.stringify(value)
    return serialized.length > 48 ? `${serialized.slice(0, 48)}…` : serialized
  } catch {
    return 'objeto'
  }
}

/**
 * Selector de variables de Workflows (F3/F8).
 *
 * Lista `vars`, `trigger.*`, `meta.*` y salidas `steps.<nodo>.<clave>` con
 * búsqueda y vista previa usando el contexto del último run cuando existe.
 */
export function WorkflowVariablePicker({
  variables,
  nodes,
  catalogTree,
  sample,
  onPick,
}: {
  variables?: Record<string, unknown>
  nodes?: WorkflowNode[]
  catalogTree?: OperationCategoryNode[]
  sample?: unknown
  onPick?: (token: string) => void
}) {
  const [query, setQuery] = useState('')

  const entries = useMemo<VariableEntry[]>(() => {
    const list: VariableEntry[] = []
    const vars = variables ?? {}
    for (const [key, value] of Object.entries(vars)) {
      list.push({
        token: `{{${key}}}`,
        group: 'Variable',
        hint: `vars.${key}`,
        preview: previewValue(resolveSample(sample, key) ?? value),
      })
    }
    list.push(
      { token: '{{trigger.body}}', group: 'Disparador', hint: 'cuerpo JSON recibido' },
      { token: '{{trigger.query}}', group: 'Disparador', hint: 'parámetros de URL' },
      { token: '{{trigger.headers}}', group: 'Disparador', hint: 'cabeceras capturadas' },
      { token: '{{meta.runId}}', group: 'Sistema', hint: 'ID de la ejecución' },
    )
    const operations = catalogTree?.flatMap((category) => category.operations) ?? []
    for (const node of nodes ?? []) {
      if (node.kind === 'NOTE' || node.kind === 'TRIGGER') continue
      if (node.kind === 'ACTION') {
        const key = String(node.config?.action ?? node.config?.operationKey ?? '')
        const operation = operations.find((item) => item.key === key || item.legacyKeys.includes(key))
        if (operation?.outputKeys?.length) {
          for (const output of operation.outputKeys) {
            list.push({
              token: `{{steps.${node.id}.${output}}}`,
              group: 'Paso',
              hint: node.label || operation.label,
            })
          }
          continue
        }
      }
      list.push({ token: `{{steps.${node.id}}}`, group: 'Paso', hint: node.label || node.kind })
    }
    return list.map((entry) => {
      if (entry.preview !== undefined) return entry
      const key = entry.token.replace(/^\{\{|\}\}$/g, '')
      const resolved = resolveSample(sample, key)
      return resolved === undefined ? entry : { ...entry, preview: previewValue(resolved) }
    })
  }, [variables, nodes, catalogTree, sample])

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase()
    const matches = needle
      ? entries.filter((entry) =>
          `${entry.token} ${entry.group} ${entry.hint ?? ''}`.toLowerCase().includes(needle),
        )
      : entries
    return matches.slice(0, 80)
  }, [entries, query])

  return (
    <details className="rounded-xl border border-slate-200 bg-slate-50/60 px-3 py-2">
      <summary className="cursor-pointer text-xs font-semibold text-slate-600">
        Insertar variable ({entries.length})
      </summary>
      <div className="mt-2 grid gap-2">
        <div className="relative">
          <Search className="pointer-events-none absolute left-2 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
          <Input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Buscar variable…"
            className="h-9 rounded-lg bg-white pl-7 text-xs"
          />
        </div>
        <p className="text-[11px] text-slate-500">
          Haz clic en una variable para insertarla en el último campo enfocado.
        </p>
        <div className="max-h-48 space-y-1 overflow-y-auto">
          {filtered.length === 0 ? (
            <p className="px-1 text-[11px] text-slate-500">Sin coincidencias.</p>
          ) : (
            filtered.map((entry) => (
              <button
                key={entry.token}
                type="button"
                onClick={() => onPick?.(entry.token)}
                className="flex w-full items-center justify-between gap-2 rounded-lg border border-transparent bg-white px-2 py-1 text-left transition hover:border-slate-200"
              >
                <span className="min-w-0">
                  <code className="block truncate text-[11px] text-slate-800">{entry.token}</code>
                  <span className="block truncate text-[10px] text-slate-400">
                    {entry.group}
                    {entry.hint ? ` · ${entry.hint}` : ''}
                  </span>
                </span>
                {entry.preview ? (
                  <span className="max-w-[45%] truncate rounded bg-slate-100 px-1.5 py-0.5 text-[10px] text-slate-600">
                    {entry.preview}
                  </span>
                ) : null}
              </button>
            ))
          )}
        </div>
      </div>
    </details>
  )
}

