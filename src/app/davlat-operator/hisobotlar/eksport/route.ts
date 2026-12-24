import { NextResponse, type NextRequest } from 'next/server'
import { AuthError, requireUser } from '@/lib/auth/rbac'
import { parseReportRange } from '@/lib/auction/report'
import { csvRow, upliftPercent } from '@/lib/auction/rules'
import { formatDateTime } from '@/lib/format'
import { getT } from '@/lib/i18n/server'
import { rateLimit } from '@/lib/rate-limit'
import { listReportRows } from '@/server/auctions/queries'

export const dynamic = 'force-dynamic'

/** CSV export of the operator's auctions for a period (cells escaped against formula injection). */
export async function GET(req: NextRequest) {
  let user
  try {
    user = await requireUser('state_operator')
  } catch (err) {
    if (err instanceof AuthError) return NextResponse.json({ error: err.code }, { status: err.code === 'UNAUTHENTICATED' ? 401 : 403 })
    throw err
  }
  if (!(await rateLimit(`auction-csv:${user.id}`, 10, 60))) return NextResponse.json({ error: 'rate_limited' }, { status: 429 })
  const sp = req.nextUrl.searchParams
  const range = parseReportRange(sp.get('from') ?? undefined, sp.get('to') ?? undefined, new Date())
  const [t, rows] = await Promise.all([getT(), listReportRows(user, range.from, range.to)])
  const c = t.operator.reports.csv
  const lines = [
    csvRow([c.lot, c.title, c.type, c.status, c.startingPrice, c.finalPrice, c.uplift, c.bids, c.participants, c.startsAt, c.endsAt, c.winner]),
    ...rows.map((r) => {
      const sold = !!r.winnerId && (r.status === 'ended' || r.status === 'finalized')
      return csvRow([
        r.lotNumber,
        r.title,
        t.auction.types[r.type],
        t.auction.status[r.status],
        r.startingPrice,
        sold ? r.finalPrice : null,
        sold ? upliftPercent(r.finalPrice, r.startingPrice) : null,
        r.bidCount,
        r.participants,
        formatDateTime(r.startsAt),
        formatDateTime(r.endsAt),
        sold ? c.yes : c.no,
      ])
    }),
  ]
  // BOM so Excel opens UTF-8 (Uzbek/Russian text) correctly.
  const body = `\uFEFF${lines.join('\r\n')}\r\n`
  const filename = `auktsionlar_${range.fromInput}_${range.toInput}.csv`
  return new NextResponse(body, {
    headers: {
      'Content-Type': 'text/csv; charset=utf-8',
      'Content-Disposition': `attachment; filename="${filename}"`,
      'Cache-Control': 'no-store',
    },
  })
}
