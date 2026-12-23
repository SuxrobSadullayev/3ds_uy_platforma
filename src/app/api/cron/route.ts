import { timingSafeEqual } from 'node:crypto'
import { NextResponse, type NextRequest } from 'next/server'
import { purgeExpiredSessions } from '@/lib/auth/session'
import { tickAuctions } from '@/server/auctions/jobs'
import { notifySavedSearches } from '@/server/buyer/jobs'
import { runWatchlist } from '@/server/investor/jobs'
import { markOverdueInstallments } from '@/server/r2o/jobs'

export const dynamic = 'force-dynamic'

function authorized(req: NextRequest): boolean {
  const secret = process.env.CRON_SECRET
  if (!secret) return false
  const given = Buffer.from(req.headers.get('authorization')?.replace(/^Bearer /, '') ?? '')
  const expected = Buffer.from(secret)
  return given.length === expected.length && timingSafeEqual(given, expected)
}

/** Runs periodic jobs. Call every minute: `curl -H "Authorization: Bearer $CRON_SECRET" -X POST $APP_URL/api/cron` */
export async function POST(req: NextRequest) {
  if (!authorized(req)) return NextResponse.json({ error: 'unauthorized' }, { status: 401 })
  const jobs = { tickAuctions, runWatchlist, markOverdueInstallments, notifySavedSearches, purgeExpiredSessions }
  const results: Record<string, unknown> = {}
  for (const [name, job] of Object.entries(jobs)) {
    try {
      results[name] = (await job()) ?? 'ok'
    } catch (err) {
      console.error(`[cron] ${name} failed`, err)
      results[name] = 'failed'
    }
  }
  return NextResponse.json({ ok: true, results })
}
