import { Prisma, type CrmChannelProvider } from '@prisma/client'
import { decryptChannelSecret, encryptChannelSecret } from '@/lib/crm-channel-secrets'
import { normalizeString } from '@/lib/crm'
import { parseJsonObject } from '@/lib/crm-omnichannel'
import { requireTikTokOAuthEnv } from '@/lib/crm-tiktok-oauth'

/**
 * Integración nativa de TikTok (ENTREGA 2: esqueleto de arquitectura).
 *
 * Proveedores: TIKTOK_LEADS (Lead Generation) y TIKTOK_MESSAGING (Business Messaging).
 *
 * IMPORTANTE: los endpoints y scopes de OAuth/API de TikTok deben verificarse
 * contra la documentación oficial antes de ENTREGA 3/4. Aquí NO se simulan
 * conexiones: las funciones de API lanzan error explícito hasta contar con
 * credenciales y aprobaciones verificadas.
 */

export const TIKTOK_PROVIDERS: CrmChannelProvider[] = ['TIKTOK_LEADS', 'TIKTOK_MESSAGING']

export type TikTokAdvertiserAccount = { id: string; name: string }
export type TikTokBusinessAccount = { id: string; name: string }

export type TikTokConnectionSnapshot = {
  connectedUserId: string | null
  connectedUserName: string | null
  tokenType: string | null
  tokenKind: string | null
  grantedScopes: string[]
  expiresAt: string | null
  advertiserAccounts: TikTokAdvertiserAccount[]
  businessAccounts: TikTokBusinessAccount[]
}

export function isTikTokProvider(provider: CrmChannelProvider): boolean {
  return provider === 'TIKTOK_LEADS' || provider === 'TIKTOK_MESSAGING'
}

export function getTikTokAccessToken(settingsJson: unknown): string {
  const settings = parseJsonObject(settingsJson)
  const encrypted = normalizeString(settings.tiktokAccessTokenEncrypted)
  if (encrypted) return decryptChannelSecret(encrypted)
  return normalizeString(settings.tiktokAccessToken || settings.accessToken)
}

export function getTikTokRefreshToken(settingsJson: unknown): string {
  const settings = parseJsonObject(settingsJson)
  const encrypted = normalizeString(settings.tiktokRefreshTokenEncrypted)
  if (encrypted) return decryptChannelSecret(encrypted)
  return normalizeString(settings.tiktokRefreshToken)
}

export function isTikTokSandboxEnabled(settingsJson: unknown): boolean {
  const settings = parseJsonObject(settingsJson)
  if (settings.tiktokSandbox === true) return true
  return normalizeString(process.env.TIKTOK_SANDBOX).toLowerCase() === 'true'
}

export function buildTikTokSettingsPatch(args: {
  currentSettingsJson: unknown
  snapshot: TikTokConnectionSnapshot
  accessToken: string
  refreshToken?: string | null
  refreshTokenExpiresAt?: string | null
  selectedAdvertiserId?: string | null
  selectedBusinessAccountId?: string | null
}) {
  const settings = parseJsonObject(args.currentSettingsJson)

  const settingsPatch: Record<string, unknown> = {
    ...settings,
    tiktokConnectedAt: new Date().toISOString(),
    tiktokConnectedUserId: args.snapshot.connectedUserId,
    tiktokConnectedUserName: args.snapshot.connectedUserName,
    tiktokGrantedScopes: args.snapshot.grantedScopes,
    tiktokTokenType: args.snapshot.tokenType,
    tiktokTokenKind: args.snapshot.tokenKind,
    tiktokTokenExpiresAt: args.snapshot.expiresAt,
    tiktokLastSyncAt: new Date().toISOString(),
    tiktokAccessTokenEncrypted: encryptChannelSecret(args.accessToken),
    tiktokAdvertiserAccounts: args.snapshot.advertiserAccounts,
    tiktokBusinessAccounts: args.snapshot.businessAccounts,
    tiktokSelectedAdvertiserId: normalizeString(args.selectedAdvertiserId) || normalizeString(settings.tiktokSelectedAdvertiserId) || null,
    tiktokSelectedBusinessAccountId: normalizeString(args.selectedBusinessAccountId) || normalizeString(settings.tiktokSelectedBusinessAccountId) || null,
  }

  if (args.refreshToken) {
    settingsPatch.tiktokRefreshTokenEncrypted = encryptChannelSecret(args.refreshToken)
    settingsPatch.tiktokRefreshTokenExpiresAt = normalizeString(args.refreshTokenExpiresAt) || normalizeString(settings.tiktokRefreshTokenExpiresAt) || null
  }

  return settingsPatch as Prisma.InputJsonValue
}

export function clearTikTokSettings(settingsJson: unknown) {
  const settings = parseJsonObject(settingsJson)
  const next = { ...settings }

  for (const key of [
    'tiktokConnectedAt',
    'tiktokConnectedUserId',
    'tiktokConnectedUserName',
    'tiktokGrantedScopes',
    'tiktokTokenType',
    'tiktokTokenKind',
    'tiktokTokenExpiresAt',
    'tiktokLastSyncAt',
    'tiktokAccessTokenEncrypted',
    'tiktokRefreshTokenEncrypted',
    'tiktokRefreshTokenExpiresAt',
    'tiktokAdvertiserAccounts',
    'tiktokBusinessAccounts',
    'tiktokSelectedAdvertiserId',
    'tiktokSelectedBusinessAccountId',
  ]) {
    delete next[key]
  }

  return next as Prisma.InputJsonValue
}

// ---------------------------------------------------------------------------
// Lead Generation API de TikTok (Marketing API v1.3).
//
// Endpoints oficiales (verificables en la doc "TikTok Lead Generation / Lead Ads"):
//   Base  : https://business-api.tiktok.com/open_api/v1.3
//   Forms : GET  /lead_ads/form/get/
//   Leads : GET  /lead_ads/lead/get/
//   Webhook subscribe  : POST /lead_ads/webhook/subscribe/
//   Webhook unsubscribe: POST /lead_ads/webhook/unsubscribe/
//
// Convención de autenticación de Marketing API v1.3: header `Access-Token`.
// Respuesta envuelta en `{ code, message, request_id, data }` (code 0 = éxito).
// NO se simulan respuestas: si TikTok no devuelve datos reales, se lanza error.
// ---------------------------------------------------------------------------

const TIKTOK_LEAD_ADS_BASE_URL = normalizeString(process.env.TIKTOK_LEAD_ADS_BASE_URL) || 'https://business-api.tiktok.com/open_api/v1.3'

type TikTokApiEnvelope<T> = {
  code?: number
  message?: string
  request_id?: string
  data?: T | null
}

export type TikTokLeadForm = {
  id: string
  name: string
}

export type TikTokLeadField = {
  name: string
  values?: string[]
  value?: string
}

export type TikTokLead = {
  lead_id?: string
  id?: string
  form_id?: string
  advertiser_id?: string
  campaign_id?: string
  adgroup_id?: string
  ad_id?: string
  campaign_name?: string
  ad_name?: string
  created_time?: number
  field_data?: TikTokLeadField[]
  [key: string]: unknown
}

async function tiktokGet<T>(path: string, accessToken: string, params: Record<string, string | number | undefined>) {
  const url = new URL(`${TIKTOK_LEAD_ADS_BASE_URL}${path}`)
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== null && value !== '') url.searchParams.set(key, String(value))
  }

  const response = await fetch(url, {
    headers: { 'Access-Token': accessToken, Accept: 'application/json' },
    cache: 'no-store',
  })
  const payload = (await response.json().catch(() => ({}))) as TikTokApiEnvelope<T>

  if (!response.ok || (typeof payload.code === 'number' && payload.code !== 0)) {
    throw new Error(payload.message || `TikTok API respondió con HTTP ${response.status}`)
  }

  return payload
}

async function tiktokPost<T>(path: string, accessToken: string, body: Record<string, unknown>) {
  const response = await fetch(`${TIKTOK_LEAD_ADS_BASE_URL}${path}`, {
    method: 'POST',
    headers: { 'Access-Token': accessToken, 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify(body),
    cache: 'no-store',
  })
  const payload = (await response.json().catch(() => ({}))) as TikTokApiEnvelope<T>

  if (!response.ok || (typeof payload.code === 'number' && payload.code !== 0)) {
    throw new Error(payload.message || `TikTok API respondió con HTTP ${response.status}`)
  }

  return payload
}

export async function listTikTokAdvertiserAccounts(accessToken: string): Promise<TikTokAdvertiserAccount[]> {
  const { appId, appSecret } = requireTikTokOAuthEnv()
  const payload = await tiktokGet<{ list?: Array<Record<string, unknown>> }>('/oauth/advertiser/get/', accessToken, {
    app_id: appId,
    secret: appSecret,
    access_token: accessToken,
  })

  const list = Array.isArray(payload.data?.list) ? payload.data.list : []
  return list
    .map((item) => {
      const id = normalizeString(item.advertiser_id) || normalizeString(item.id)
      const name = normalizeString(item.advertiser_name) || normalizeString(item.name) || id
      return { id, name }
    })
    .filter((item) => item.id)
}

export async function listTikTokLeadForms(accessToken: string, advertiserId: string): Promise<TikTokLeadForm[]> {
  const payload = await tiktokGet<{ list?: Array<Record<string, unknown>> }>('/lead_ads/form/get/', accessToken, {
    advertiser_id: advertiserId,
    page: 1,
    page_size: 100,
  })

  const list = Array.isArray(payload.data?.list) ? payload.data.list : []
  return list
    .map((item) => {
      const id = normalizeString(item.form_id) || normalizeString(item.id)
      const name = normalizeString(item.form_name) || normalizeString(item.name) || id
      return { id, name }
    })
    .filter((item) => item.id)
}

export async function fetchTikTokLeads(args: {
  accessToken: string
  advertiserId: string
  formId?: string
  page?: number
  pageSize?: number
  startTime?: string
  endTime?: string
}): Promise<TikTokLead[]> {
  const payload = await tiktokGet<{ list?: TikTokLead[] }>('/lead_ads/lead/get/', args.accessToken, {
    advertiser_id: args.advertiserId,
    form_id: args.formId,
    page: args.page ?? 1,
    page_size: args.pageSize ?? 50,
    start_time: args.startTime,
    end_time: args.endTime,
  })

  return Array.isArray(payload.data?.list) ? payload.data.list : []
}

export async function fetchTikTokLead(accessToken: string, leadId: string): Promise<TikTokLead | null> {
  const payload = await tiktokGet<{ list?: TikTokLead[] }>('/lead_ads/lead/get/', accessToken, {
    lead_id: leadId,
    page: 1,
    page_size: 1,
  })

  return Array.isArray(payload.data?.list) && payload.data.list.length ? payload.data.list[0] : null
}

export async function subscribeTikTokLeadWebhook(accessToken: string, subscribeUrl: string): Promise<boolean> {
  const { appId, appSecret } = requireTikTokOAuthEnv()
  await tiktokPost<unknown>('/lead_ads/webhook/subscribe/', accessToken, {
    app_id: appId,
    secret: appSecret,
    subscribe_url: subscribeUrl,
  })
  return true
}

export async function unsubscribeTikTokLeadWebhook(accessToken: string): Promise<boolean> {
  const { appId, appSecret } = requireTikTokOAuthEnv()
  await tiktokPost<unknown>('/lead_ads/webhook/unsubscribe/', accessToken, {
    app_id: appId,
    secret: appSecret,
  })
  return true
}

export function normalizeTikTokLeadFields(lead: TikTokLead): Record<string, string> {
  const fields: Record<string, string> = {}
  const rawFields = Array.isArray(lead.field_data) ? lead.field_data : []

  for (const row of rawFields) {
    const name = normalizeString(row.name)
    if (!name) continue
    const values = Array.isArray(row.values) && row.values.length
      ? row.values.map((value) => normalizeString(value)).filter(Boolean)
      : [normalizeString(row.value)].filter(Boolean)
    fields[name] = values.join(', ')
  }

  return fields
}

export function extractTikTokLeadContact(lead: TikTokLead) {
  const fields = normalizeTikTokLeadFields(lead)
  const pick = (...aliases: string[]) => {
    for (const alias of aliases) {
      const value = normalizeString(fields[alias])
      if (value) return value
    }
    return ''
  }

  return {
    name: pick('full_name', 'name', 'nombre'),
    email: pick('email', 'correo', 'correo_electronico').toLowerCase(),
    phone: pick('phone_number', 'phone', 'telefono', 'celular', 'mobile_phone'),
    company: pick('company_name', 'company', 'empresa'),
    city: pick('city', 'ciudad'),
    message: pick('message', 'mensaje', 'comentarios', 'comments'),
    jobTitle: pick('job_title', 'cargo', 'position'),
  }
}

export function getTikTokLeadId(lead: TikTokLead): string {
  return normalizeString(lead.lead_id) || normalizeString(lead.id)
}
