import { Queue } from 'bullmq'
import type { ConnectionOptions } from 'bullmq'

export type MarketingCampaignJob = {
  campaignId: string
  empresaId: string
  recipientId: string
}

function getRedisUrl(): string {
  return (process.env.REDIS_URL || '').trim()
}

export function isMarketingQueueEnabled(): boolean {
  return Boolean(getRedisUrl())
}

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

function getConnection(): ConnectionOptions {
  const url = getRedisUrl()
  if (!url) throw new Error('Falta REDIS_URL para usar la cola de campañas')
  return parseRedisUrlToConnectionOptions(url)
}

let _queue: Queue | null = null

export function getMarketingCampaignQueue(): Queue {
  if (_queue) return _queue
  _queue = new Queue('marketing-campaigns', {
    connection: getConnection(),
    defaultJobOptions: {
      attempts: 5,
      backoff: { type: 'exponential', delay: 5000 },
      removeOnComplete: 500,
      removeOnFail: 2000,
    },
  })
  return _queue
}

/**
 * Encola un destinatario. `jobId = recipientId` garantiza idempotencia: BullMQ
 * descarta duplicados del mismo destinatario mientras el job exista.
 */
export async function enqueueCampaignRecipient(job: MarketingCampaignJob): Promise<void> {
  const queue = getMarketingCampaignQueue()
  await queue.add('send-recipient', job, { jobId: job.recipientId })
}
