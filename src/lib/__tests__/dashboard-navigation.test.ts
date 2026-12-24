import { describe, expect, it } from 'vitest'
import { isNavHrefActiveForPath } from '@/lib/dashboard-navigation'
import { DASHBOARD_NAV_CATALOG } from '@/lib/product-architecture'

const knownHrefs = DASHBOARD_NAV_CATALOG.map((item) => item.href)

describe('isNavHrefActiveForPath', () => {
  it('activa la opción cuando la ruta coincide exactamente', () => {
    expect(isNavHrefActiveForPath('/dashboard/inventario', '/dashboard/inventario', knownHrefs)).toBe(true)
    expect(
      isNavHrefActiveForPath('/dashboard/inventario/movimientos', '/dashboard/inventario/movimientos', knownHrefs),
    ).toBe(true)
  })

  it('no activa la ruta padre cuando existe una opción más específica', () => {
    // Inventario: "Existencias" es la ruta padre de Movimientos/Traslados/Abastecimiento.
    expect(
      isNavHrefActiveForPath('/dashboard/inventario/movimientos', '/dashboard/inventario', knownHrefs),
    ).toBe(false)
    expect(
      isNavHrefActiveForPath('/dashboard/inventario/traslados', '/dashboard/inventario', knownHrefs),
    ).toBe(false)
    expect(
      isNavHrefActiveForPath('/dashboard/inventario/abastecimiento', '/dashboard/inventario', knownHrefs),
    ).toBe(false)

    expect(
      isNavHrefActiveForPath('/dashboard/inventario/movimientos', '/dashboard/inventario/traslados', knownHrefs),
    ).toBe(false)
  })

  it('mantiene activa la ruta padre en subrutas sin opción propia', () => {
    // `/dashboard/compras/plantilla` no tiene entrada en el catálogo, la sección sigue activa.
    expect(isNavHrefActiveForPath('/dashboard/compras/plantilla', '/dashboard/compras', knownHrefs)).toBe(true)
    expect(
      isNavHrefActiveForPath('/dashboard/cotizaciones/abc-123', '/dashboard/cotizaciones', knownHrefs),
    ).toBe(true)
  })

  it('no activa opciones ajenas a la ruta', () => {
    expect(isNavHrefActiveForPath('/dashboard/pos', '/dashboard/compras', knownHrefs)).toBe(false)
    expect(isNavHrefActiveForPath('/dashboard/proveedores', '/dashboard/productos', knownHrefs)).toBe(false)
  })

  it('ignora query string y hash al comparar', () => {
    expect(
      isNavHrefActiveForPath('/dashboard/compras', '/dashboard/compras?mode=order', knownHrefs),
    ).toBe(true)
    expect(
      isNavHrefActiveForPath('/dashboard/inventario/movimientos#top', '/dashboard/inventario', knownHrefs),
    ).toBe(false)
  })

  it('ninguna opción del catálogo se auto-bloquea por un hijo más específico', () => {
    for (const item of DASHBOARD_NAV_CATALOG) {
      expect(isNavHrefActiveForPath(item.href, item.href, knownHrefs)).toBe(true)
    }
  })
})
