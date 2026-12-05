import { prisma } from '@/lib/prisma'

/** Estadísticas del módulo. Distingue métricas no disponibles (null) de valores cero. */

export type CampaignStats = {
  total: number
  sent: number
  delivered: number
  read: number
  failed: number
  replied: number
  pending: number
  deliveryRate: number | null
  readRate: number | null
  replyRate: number | null
}

function rate(numerator: number, denominator: number): number | null {
  if (!denominator) return null
  return Math.round((numerator / denominator) * 1000) / 10
}

export async function getCampaignStats(campaignId: string): Promise<CampaignStats> {
  const [counts, replied] = await Promise.all([
    prisma.marketingCampaignRecipient.groupBy({
      by: ['status'],
      where: { campaignId },
      _count: { _all: true },
    }),
    prisma.marketingCampaignRecipient.count({
      where: { campaignId, repliedAt: { not: null } },
    }),
  ])

  const get = (status: string) => counts.find((c) => c.status === status)?._count._all ?? 0

  const total = counts.reduce((acc, c) => acc + c._count._all, 0)
  const sent = get('SENT') + get('DELIVERED') + get('READ') + get('REPLIED')
  const delivered = get('DELIVERED') + get('READ') + get('REPLIED')
  const read = get('READ') + get('REPLIED')
  const failed = get('FAILED')
  const pending = get('PENDING') + get('QUEUED') + get('SENDING')

  return {
    total,
    sent,
    delivered,
    read,
    failed,
    replied,
    pending,
    deliveryRate: rate(delivered, sent),
    readRate: rate(read, delivered),
    replyRate: rate(replied, delivered),
  }
}

export async function getDashboardStats(empresaId: string) {
  const [campaigns, recipientsByStatus, recipientsByChannel] = await Promise.all([
    prisma.marketingCampaign.groupBy({
      by: ['status'],
      where: { empresaId },
      _count: { _all: true },
    }),
    prisma.marketingCampaignRecipient.groupBy({
      by: ['status'],
      where: { empresaId },
      _count: { _all: true },
    }),
    prisma.marketingCampaignRecipient.groupBy({
      by: ['channel'],
      where: { empresaId },
      _count: { _all: true },
    }),
  ])

  const countBy = (rows: Array<{ _count: { _all: number } } & Record<string, unknown>>, key: string, value: string) =>
    rows.find((row) => row[key] === value)?._count._all ?? 0

  const totalCampaigns = campaigns.reduce((acc, c) => acc + c._count._all, 0)

  return {
    totalCampaigns,
    activeCampaigns: countBy(campaigns, 'status', 'SENDING'),
    scheduledCampaigns: countBy(campaigns, 'status', 'SCHEDULED'),
    sent: countBy(recipientsByStatus, 'status', 'SENT') + countBy(recipientsByStatus, 'status', 'DELIVERED') + countBy(recipientsByStatus, 'status', 'READ') + countBy(recipientsByStatus, 'status', 'REPLIED'),
    delivered: countBy(recipientsByStatus, 'status', 'DELIVERED') + countBy(recipientsByStatus, 'status', 'READ') + countBy(recipientsByStatus, 'status', 'REPLIED'),
    read: countBy(recipientsByStatus, 'status', 'READ') + countBy(recipientsByStatus, 'status', 'REPLIED'),
    failed: countBy(recipientsByStatus, 'status', 'FAILED'),
    replied: recipientsByStatus.filter((r) => r.status === 'REPLIED').reduce((acc, r) => acc + r._count._all, 0),
    byChannel: recipientsByChannel.map((row) => ({ channel: row.channel, count: row._count._all })),
  }
}
