'use client'

import { useEffect, useState } from 'react'
import {
  buildOperationTree,
  type CatalogOperation,
  type OperationCategoryNode,
} from '@/lib/workflows/catalog-ui'

/**
 * Carga el catálogo de operaciones (F8) desde `/api/workflows/catalog` y lo
 * expone como árbol de dos niveles (categoría → operaciones) para el panel.
 */
export function useWorkflowCatalog() {
  const [tree, setTree] = useState<OperationCategoryNode[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let active = true

    void (async () => {
      try {
        const response = await fetch('/api/workflows/catalog', { cache: 'no-store' })
        const json = (await response.json().catch(() => ({}))) as {
          success?: boolean
          data?: { categories?: OperationCategoryNode[]; operations?: CatalogOperation[] }
          error?: string
        }
        if (!active) return
        if (!json.success || !json.data) {
          setError(json.error || 'No se pudo cargar el catálogo.')
          return
        }
        setTree(json.data.categories ?? buildOperationTree(json.data.operations ?? []))
        setError(null)
      } catch (caught) {
        if (active) setError(caught instanceof Error ? caught.message : 'Error cargando el catálogo')
      } finally {
        if (active) setLoading(false)
      }
    })()

    return () => {
      active = false
    }
  }, [])

  return { tree, loading, error }
}
