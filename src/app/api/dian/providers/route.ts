import { NextResponse } from 'next/server'
import { ModuleKey } from '@prisma/client'
import { requireApiAccess } from '@/lib/api-rbac'
import { DIAN_PROVIDERS } from '@/lib/dian/provider-registry'

export const runtime = 'nodejs'

export async function GET() {
  const access = await requireApiAccess('POS' as ModuleKey, 'READ')
  if (!access.ok) return access.response

  const data = Object.values(DIAN_PROVIDERS).map((p) => ({
    id: p.id,
    label: p.label,
    available: p.available,
    capabilities: p.capabilities,
    defaultConfig: p.defaultConfig ?? {},
    connectionFields: p.connectionFields.map((f) => ({
      group: f.group,
      kind: f.kind,
      key: f.key,
      label: f.label,
      required: f.required ?? false,
      secret: f.secret ?? false,
      placeholder: f.placeholder,
      help: f.help,
      options: f.options ?? [],
      defaultValue: f.defaultValue,
    })),
  }))

  return NextResponse.json({ ok: true, data })
}
