import { Prisma } from '@prisma/client'
import { NextResponse } from 'next/server'
import { getRequestBaseUrl } from '@/lib/app-url'
import { verifySignedCrmState } from '@/lib/crm-channel-secrets'
import { normalizeString } from '@/lib/crm'
import { buildTikTokSettingsPatch, type TikTokConnectionSnapshot } from '@/lib/crm-tiktok'
import { exchangeTikTokAuthCode } from '@/lib/crm-tiktok-oauth'
import { prisma } from '@/lib/prisma'

export const runtime = 'nodejs'

function callbackBaseUrl(request: Request) {
  const configured = String(process.env.TIKTOK_REDIRECT_URI || '').trim()
  try {
    if (configured) return new URL(configured).origin
  } catch {
    // La validación real de TIKTOK_REDIRECT_URI ocurre al iniciar OAuth.
  }
  return getRequestBaseUrl(request) || new URL(request.url).origin
}

function dashboardRedirect(request: Request, status: 'connected' | 'error', channelId?: string | null, message?: string) {
  const url = new URL('/dashboard/crm/integraciones', callbackBaseUrl(request))
  url.searchParams.set('tiktok', status)
  if (channelId) url.searchParams.set('channelId', channelId)
  if (message) url.searchParams.set('message', message)
  return NextResponse.redirect(url)
}

function buildSnapshot(token: {
  open_id?: string
  scope?: string
  token_type?: string
  expires_in?: number
  advertiser_ids?: string[]
}): TikTokConnectionSnapshot {
  return {
    connectedUserId: normalizeString(token.open_id) || null,
    connectedUserName: null,
    tokenType: normalizeString(token.token_type) || 'Bearer',
    tokenKind: 'oauth',
    grantedScopes: normalizeString(token.scope).split(',').map((item) => item.trim()).filter(Boolean),
    expiresAt: typeof token.expires_in === 'number' && token.expires_in > 0
      ? new Date(Date.now() + token.expires_in * 1000).toISOString()
      : null,
    advertiserAccounts: (token.advertiser_ids ?? []).map((id) => ({ id, name: id })),
    businessAccounts: [],
  }
}

export async function GET(request: Request) {
  const url = new URL(request.url)
  const oauthError = normalizeString(url.searchParams.get('error') || url.searchParams.get('error_code') || url.searchParams.get('error_description'))
  const authCode = normalizeString(url.searchParams.get('code') || url.searchParams.get('auth_code'))
  const state = verifySignedCrmState(normalizeString(url.searchParams.get('state')))

  if (oauthError) {
    return dashboardRedirect(request, 'error', state?.channelId, oauthError)
  }

  if (!authCode || !state) {
    return dashboardRedirect(request, 'error', null, 'La respuesta OAuth de TikTok no es válida o expiró.')
  }

  try {
    const channel = await prisma.crmChannelConnection.findFirst({
      where: {
        id: state.channelId,
        empresaId: state.empresaId,
      },
      select: {
        id: true,
        empresaId: true,
        sedeId: true,
        provider: true,
        status: true,
        settingsJson: true,
      },
    })

    if (!channel) {
      console.error('[TikTok OAuth] Canal destino no encontrado.', { channelId: state.channelId, empresaId: state.empresaId })
      return dashboardRedirect(request, 'error', state.channelId, 'Canal no encontrado.')
    }

    const token = await exchangeTikTokAuthCode(authCode)
    if (!token.access_token) {
      return dashboardRedirect(request, 'error', channel.id, 'TikTok no devolvió un access token utilizable.')
    }

    const snapshot = buildSnapshot(token)
    const refreshTokenExpiresAt = typeof token.refresh_token_expires_in === 'number' && token.refresh_token_expires_in > 0
      ? new Date(Date.now() + token.refresh_token_expires_in * 1000).toISOString()
      : null

    const settingsJson = buildTikTokSettingsPatch({
      currentSettingsJson: channel.settingsJson,
      snapshot,
      accessToken: token.access_token,
      refreshToken: token.refresh_token ?? null,
      refreshTokenExpiresAt,
    })

    await prisma.crmChannelConnection.update({
      where: { id: channel.id },
      data: {
        status: channel.status === 'DRAFT' ? 'TESTING' : channel.status,
        settingsJson: settingsJson as Prisma.InputJsonValue,
        lastSyncAt: new Date(),
        lastErrorAt: null,
        lastErrorMessage: null,
      },
    })

    console.info('[TikTok OAuth] Conexión completada.', { channelId: channel.id, provider: channel.provider })

    return dashboardRedirect(request, 'connected', channel.id)
  } catch (error) {
    const message = error instanceof Error ? error.message : 'No se pudo completar la conexión con TikTok.'
    console.error('[TikTok OAuth] Fallo completando la conexión.', { channelId: state.channelId, error: message })

    if (state?.channelId) {
      await prisma.crmChannelConnection.updateMany({
        where: { id: state.channelId, empresaId: state.empresaId },
        data: { lastErrorAt: new Date(), lastErrorMessage: message },
      }).catch(() => undefined)
    }

    return dashboardRedirect(request, 'error', state?.channelId, message)
  }
}
