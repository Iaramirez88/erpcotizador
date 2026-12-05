import { type NextRequest, NextResponse } from 'next/server'
import { runDueScheduledCampaigns } from '@/lib/marketing/campaigns'

export const runtime = 'nodejs'

/**
 * POST /api/admin/jobs/marketing-campaigns
 * Ejecuta las campañas programadas vencidas. Requiere X-API-Key (ADMIN_API_KEY).
 */
export async function POST(request: NextRequest) {
  const apiKey = request.headers.get('X-API-Key') || request.headers.get('Authorization')?.replace('Bearer ', '')
  if (!apiKey || apiKey !== process.env.ADMIN_API_KEY) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  try {
    const started = await runDueScheduledCampaigns()
    return NextResponse.json({ success: true, started, timestamp: new Date().toISOString() })
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : 'Error ejecutando campañas' }, { status: 500 })
  }
}

export async function GET() {
  return NextResponse.json({
    endpoint: '/api/admin/jobs/marketing-campaigns',
    method: 'POST',
    description: 'Ejecuta las campañas de difusión programadas vencidas.',
    cron_setup: '*/5 * * * * curl -X POST https://joinclap.com.co/api/admin/jobs/marketing-campaigns -H "X-API-Key: YOUR_KEY"',
  })
}
