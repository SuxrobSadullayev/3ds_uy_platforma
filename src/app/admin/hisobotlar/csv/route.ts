import { NextResponse, type NextRequest } from 'next/server'
import { toCsv } from '@/lib/admin/csv'
import { PERIODS, periodRange, tashkentDateKey } from '@/lib/admin/period'
import { pickEnum } from '@/lib/admin/shape'
import { audit } from '@/lib/audit'
import { AuthError, requireUser } from '@/lib/auth/rbac'
import { periodReport } from '@/server/admin/queries'

export const dynamic = 'force-dynamic'

/** Financial & operational report for one period as CSV (metric,value rows). */
export async function GET(req: NextRequest) {
  let adminId: string
  try {
    adminId = (await requireUser('super_admin')).id
  } catch (e) {
    if (e instanceof AuthError) return new NextResponse(null, { status: e.code === 'UNAUTHENTICATED' ? 401 : 403 })
    throw e
  }
  const period = pickEnum(req.nextUrl.searchParams.get('period') ?? undefined, PERIODS)
  const date = req.nextUrl.searchParams.get('date') ?? ''
  const range = period ? periodRange(period, date) : null
  if (!period || !range) return NextResponse.json({ error: 'period and date (YYYY-MM-DD) are required' }, { status: 400 })

  const r = await periodReport(range)
  const from = tashkentDateKey(range.start)
  const to = tashkentDateKey(new Date(range.end.getTime() - 1))
  const rows: [string, string | number][] = [
    ['period', period],
    ['from', from],
    ['to', to],
    ['new_users', r.newUsers],
    ['listings_published', r.listingsPublished],
    ['deals_completed', r.dealsCompleted],
    ['deals_volume_uzs', r.dealsVolume],
    ['commission_revenue_uzs', r.commission],
    ['payments_total_uzs', r.paymentsTotal],
    ...r.byPurpose.flatMap((p): [string, number][] => [
      [`payments_${p.purpose}_count`, p.count],
      [`payments_${p.purpose}_uzs`, p.sum],
    ]),
    ['auctions_held', r.auctionsHeld],
    ['auctions_sold', r.auctionsSold],
    ['auctions_sold_value_uzs', r.auctionsSoldValue],
  ]
  await audit({ actorId: adminId, action: 'admin.export.report', entityType: 'report', metadata: { period, from, to } })
  return new NextResponse(toCsv(['metric', 'value'], rows), {
    headers: {
      'Content-Type': 'text/csv; charset=utf-8',
      'Content-Disposition': `attachment; filename="report-${period}-${from}.csv"`,
      'Cache-Control': 'private, no-store',
    },
  })
}
