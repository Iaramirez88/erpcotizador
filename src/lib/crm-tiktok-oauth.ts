import { normalizeString } from '@/lib/crm'

/**
 * Flujo OAuth de TikTok Business API (TikTok for Business / Marketing API v1.3).
 *
 * Endpoints oficiales (documentación "TikTok API for Business" - Authentication):
 * - Autorización : GET  https://business-api.tiktok.com/open_api/v1.3/oauth/authorize/
 * - Token        : POST https://business-api.tiktok.com/open_api/v1.3/oauth/token/
 *
 * El endpoint de token se usa tanto para intercambiar el `auth_code` como para
 * renovar con `refresh_token`. El cuerpo siempre es JSON y el grant_type cambia:
 *   - authorized_code : { app_id, secret, auth_code }
 *   - refresh_token   : { app_id, secret, refresh_token }
 *
 * La respuesta viene envuelta en `data`:
 *   { code, message, request_id, data: { access_token, refresh_token, advertiser_ids, expires_in, refresh_token_expires_in } }
 */

const TIKTOK_OAUTH_AUTHORIZE_URL = normalizeString(process.env.TIKTOK_OAUTH_AUTHORIZE_URL) || 'https://business-api.tiktok.com/open_api/v1.3/oauth/authorize/'
const TIKTOK_OAUTH_TOKEN_URL = normalizeString(process.env.TIKTOK_OAUTH_TOKEN_URL) || 'https://business-api.tiktok.com/open_api/v1.3/oauth/token/'

export type TikTokTokenResponse = {
  access_token?: string
  refresh_token?: string
  advertiser_ids?: string[]
  open_id?: string
  expires_in?: number
  refresh_token_expires_in?: number
  scope?: string
  token_type?: string
  error?: string
  error_description?: string
}

type TikTokTokenEnvelope = TikTokTokenResponse & {
  code?: number
  message?: string
  request_id?: string
  data?: TikTokTokenResponse | null
}

export function requireTikTokOAuthEnv() {
  const appId = normalizeString(process.env.TIKTOK_APP_ID || process.env.TIKTOK_CLIENT_KEY)
  const appSecret = normalizeString(process.env.TIKTOK_APP_SECRET || process.env.TIKTOK_CLIENT_SECRET)
  const redirectUri = normalizeString(process.env.TIKTOK_REDIRECT_URI) || 'https://joinclap.com.co/api/integrations/tiktok/account/callback/'

  if (!appId || !appSecret) {
    throw new Error('Configura TIKTOK_APP_ID y TIKTOK_APP_SECRET para conectar cuentas de TikTok.')
  }

  return { appId, appSecret, redirectUri }
}

export function getTikTokOAuthRedirectUri() {
  return requireTikTokOAuthEnv().redirectUri
}

export function buildTikTokOAuthUrl(args: { state: string; scope?: string }) {
  const { appId, redirectUri } = requireTikTokOAuthEnv()
  const url = new URL(TIKTOK_OAUTH_AUTHORIZE_URL)
  url.searchParams.set('app_id', appId)
  url.searchParams.set('state', args.state)
  url.searchParams.set('redirect_uri', redirectUri)
  if (normalizeString(args.scope)) url.searchParams.set('scope', normalizeString(args.scope)!)
  return url
}

async function requestTikTokToken(body: Record<string, unknown>): Promise<TikTokTokenResponse> {
  const response = await fetch(TIKTOK_OAUTH_TOKEN_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify(body),
    cache: 'no-store',
  })

  const payload = (await response.json().catch(() => ({}))) as TikTokTokenEnvelope
  const data = payload.data && typeof payload.data === 'object' ? payload.data : payload

  if (!response.ok || !data.access_token) {
    const message = normalizeString(data.error_description || data.error || payload.message || '')
    throw new Error(message || 'TikTok no devolvió un access token utilizable.')
  }

  return data
}

export async function exchangeTikTokAuthCode(authCode: string) {
  const { appId, appSecret } = requireTikTokOAuthEnv()
  return requestTikTokToken({
    app_id: appId,
    secret: appSecret,
    auth_code: authCode,
    grant_type: 'authorized_code',
  })
}

export async function refreshTikTokAccessToken(refreshToken: string) {
  const { appId, appSecret } = requireTikTokOAuthEnv()
  return requestTikTokToken({
    app_id: appId,
    secret: appSecret,
    grant_type: 'refresh_token',
    refresh_token: refreshToken,
  })
}
