import { NextResponse } from 'next/server'
import { AccessLevel, type Prisma } from '@prisma/client'
import { requireCapabilityAccess } from '@/lib/api-rbac'
import { assertCrmSedeAccess, normalizeString } from '@/lib/crm'
import { createSignedCrmState } from '@/lib/crm-channel-secrets'
import { buildTikTokOAuthUrl } from '@/lib/crm-tiktok-oauth'
import { makeDemoToken } from '@/lib/crm-integration-assets'
import { getRequestBaseUrl } from '@/lib/app-url'
import { prisma } from '@/lib/prisma'

export const runtime = 'nodejs'

const TIKTOK_PROVIDER_LABELS: Record<string, string> = {
  TIKTOK_MESSAGING: 'TikTok Inbox',
  TIKTOK_LEADS: 'TikTok Ads Leads',
}

export async function GET(request: Request) {
  try {
    const access = await requireCapabilityAccess({
      domain: 'CAPTACION',
      subdomain: 'CHANNELS',
      action: 'CONFIGURE',
      scope: 'SEDE',
    })
    if (!access.ok) return access.response

    const url = new URL(request.url)
    const provider = normalizeString(url.searchParams.get('provider')) === 'TIKTOK_LEADS' ? 'TIKTOK_LEADS' : 'TIKTOK_MESSAGING'
    const requestedSedeId = normalizeString(url.searchParams.get('sedeId'))
    const requestedReturnTo = normalizeString(url.searchParams.get('returnTo'))
    const returnTo = requestedReturnTo.startsWith('/dashboard/') && !requestedReturnTo.startsWith('//') ? requestedReturnTo : undefined

    let sedeId: string | null = access.sedeId || null
    if (requestedSedeId) {
      const denied = await assertCrmSedeAccess({
        sedeId: requestedSedeId,
        empresaId: access.empresaId,
        userId: access.userId,
        minLevel: AccessLevel.WRITE,
      })
      if (denied) return denied
      sedeId = requestedSedeId
    }

    const existing = await prisma.crmChannelConnection.findFirst({
      where: {
        empresaId: access.empresaId,
        provider,
        ...(sedeId ? { sedeId } : { sedeId: null }),
      },
      orderBy: { updatedAt: 'desc' },
      select: { id: true },
    })

    const channel = existing || await prisma.crmChannelConnection.create({
      data: {
        empresaId: access.empresaId,
        sedeId,
        provider,
        status: 'TESTING',
        name: TIKTOK_PROVIDER_LABELS[provider],
        verifyToken: makeDemoToken(),
        settingsJson: { bridgeKind: 'GENERIC' } as Prisma.InputJsonValue,
        createdById: access.userId,
      },
      select: { id: true },
    })

    const state = createSignedCrmState({
      channelId: channel.id,
      empresaId: access.empresaId,
      userId: access.userId,
      issuedAt: Math.floor(Date.now() / 1000),
      purpose: `TIKTOK_${provider}`,
      returnTo,
    })

    return NextResponse.redirect(buildTikTokOAuthUrl({ state }))
  } catch (error) {
    console.error('Error iniciando OAuth de TikTok:', error)
    const message = error instanceof Error ? error.message : 'No se pudo iniciar la conexión con TikTok.'
    const baseUrl = getRequestBaseUrl(request) || new URL(request.url).origin
    const url = new URL('/dashboard/crm/integraciones', baseUrl)
    url.searchParams.set('tiktok', 'error')
    url.searchParams.set('message', message)
    return NextResponse.redirect(url)
  }
}
