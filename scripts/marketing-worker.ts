import 'dotenv/config'
import { Worker, type Job, type ConnectionOptions } from 'bullmq'
import { processRecipientJob } from '../src/lib/marketing/processor'
import type { MarketingCampaignJob } from '../src/lib/marketing/queue'

function requiredEnv(name: string): string {
  const v = (process.env[name] || '').trim()
  if (!v) throw new Error(`Falta variable de entorno: ${name}`)
  return v
}

const redisUrl = requiredEnv('REDIS_URL')
const concurrency = Math.max(1, Number(process.env.MARKETING_WORKER_CONCURRENCY || 5) || 5)

function parseRedisUrlToConnectionOptions(url: string): ConnectionOptions {
  const u = new URL(url)
  const isTls = u.protocol === 'rediss:'
  const port = u.port ? Number(u.port) : 6379
  const username = u.username ? decodeURIComponent(u.username) : undefined
  const password = u.password ? decodeURIComponent(u.password) : undefined
  const db = u.pathname && u.pathname !== '/' ? Number(u.pathname.replace('/', '')) : undefined

  return {
    host: u.hostname,
    port,
    username,
    password,
    db: Number.isFinite(db as number) ? (db as number) : undefined,
    tls: isTls ? {} : undefined,
    maxRetriesPerRequest: null,
    enableReadyCheck: true,
  }
}

const connection = parseRedisUrlToConnectionOptions(redisUrl)

const worker = new Worker<MarketingCampaignJob>(
  'marketing-campaigns',
  async (job: Job<MarketingCampaignJob>) => {
    const startedAt = Date.now()
    try {
      await processRecipientJob(job.data)
      console.log(`[MARKETING-WORKER] recipientId=${job.data.recipientId} ok durationMs=${Date.now() - startedAt}`)
    } catch (err) {
      console.warn(`[MARKETING-WORKER] recipientId=${job.data.recipientId} reintentable durationMs=${Date.now() - startedAt}: ${err instanceof Error ? err.message : err}`)
      throw err
    }
  },
  { connection, concurrency, lockDuration: 5 * 60 * 1000, maxStalledCount: 1 }
)

worker.on('ready', () => {
  console.log(`[MARKETING-WORKER] listo. concurrency=${concurrency}`)
})

worker.on('error', (err: unknown) => {
  console.error('[MARKETING-WORKER] error:', err)
})

worker.on('failed', (job: Job<MarketingCampaignJob> | undefined, err: unknown) => {
  console.error(`[MARKETING-WORKER] job falló id=${job?.id}:`, err instanceof Error ? err.message : err)
})

process.on('SIGINT', async () => {
  console.log('[MARKETING-WORKER] cerrando...')
  await worker.close()
  process.exit(0)
})
