import 'dotenv/config'
import { Worker, type Job, type ConnectionOptions } from 'bullmq'
import { prisma } from '../src/lib/prisma'
import { sendWebPushNotifications } from '../src/lib/notification-delivery'
import type { NotificationWebPushJob } from '../src/lib/notification-queue'

function requiredEnv(name: string): string {
  const v = (process.env[name] || '').trim()
  if (!v) throw new Error(`Falta variable de entorno: ${name}`)
  return v
}

const redisUrl = requiredEnv('REDIS_URL')
const concurrency = Math.max(1, Number(process.env.NOTIFICATION_WORKER_CONCURRENCY || 5) || 5)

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

const worker = new Worker<NotificationWebPushJob>(
  'notifications',
  async (job: Job<NotificationWebPushJob>) => {
    const startedAt = Date.now()
    await sendWebPushNotifications(prisma, job.data.payloads)
    console.log(`[NOTIFICATION-WORKER] ok payloads=${job.data.payloads.length} durationMs=${Date.now() - startedAt}`)
  },
  { connection, concurrency, lockDuration: 60 * 1000, maxStalledCount: 1 }
)

worker.on('ready', () => {
  console.log(`[NOTIFICATION-WORKER] listo. concurrency=${concurrency}`)
})

worker.on('error', (err: unknown) => {
  console.error('[NOTIFICATION-WORKER] error:', err)
})

worker.on('failed', (job: Job<NotificationWebPushJob> | undefined, err: unknown) => {
  console.error(`[NOTIFICATION-WORKER] job falló id=${job?.id}:`, err instanceof Error ? err.message : err)
})

process.on('SIGINT', async () => {
  console.log('[NOTIFICATION-WORKER] cerrando...')
  await worker.close()
  process.exit(0)
})
