import { NextResponse } from 'next/server'
import { AuthError, requireUser } from '@/lib/auth/rbac'
import { getT } from '@/lib/i18n/server'
import { tashkentDateKey } from '@/lib/realtor/calendar'
import { toCsv } from '@/lib/realtor/csv'
import { realtorDeals } from '@/server/realtor/queries'

export const dynamic = 'force-dynamic'

/** CSV of the realtor's deals with commission (formula-injection safe). */
export async function GET() {
  let userId: string
  try {
    userId = (await requireUser('realtor')).id
  } catch (err) {
    if (err instanceof AuthError) return NextResponse.json({ error: err.code }, { status: err.code === 'UNAUTHENTICATED' ? 401 : 403 })
    throw err
  }
  const [t, deals] = await Promise.all([getT(), realtorDeals(userId)])
  const h = t.realtor.csv
  const csv = toCsv(
    [h.property, h.status, h.amount, h.commission, h.created, h.completed],
    deals.map((d) => [
      d.propertyTitle,
      t.realtor.commission.dealStatus[d.status],
      d.amount,
      d.realtorCommissionAmount,
      tashkentDateKey(d.createdAt),
      d.completedAt ? tashkentDateKey(d.completedAt) : null,
    ]),
  )
  return new NextResponse(csv, {
    headers: {
      'Content-Type': 'text/csv; charset=utf-8',
      'Content-Disposition': `attachment; filename="rieltor-hisobot-${tashkentDateKey(new Date())}.csv"`,
      'Cache-Control': 'no-store',
    },
  })
}
