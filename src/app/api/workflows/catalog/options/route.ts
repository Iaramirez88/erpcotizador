import { NextResponse } from 'next/server'
import { requireCapabilityAccess } from '@/lib/api-rbac'

export const runtime = 'nodejs'

/**
 * Opciones dinámicas del catálogo (F3: stub).
 *
 * Los resolvers reales (p. ej. `crm.stages`, `crm.pipelines`, usuarios de una
 * sede) llegan en F6; por ahora se devuelve una lista vacía para no romper el
 * contrato de la UI.
 */
export async function GET() {
  const access = await requireCapabilityAccess({
    domain: 'CAPTACION',
    subdomain: 'WORKFLOWS',
    action: 'READ',
    scope: 'SEDE',
  })
  if (!access.ok) return access.response

  return NextResponse.json({ success: true, data: { options: [] } })
}
