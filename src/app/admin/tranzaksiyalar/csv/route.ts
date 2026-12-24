import { NextResponse, type NextRequest } from 'next/server'
import { toCsv } from '@/lib/admin/csv'
import { parseLocalDate } from '@/lib/admin/period'
import { pickEnum, pickString } from '@/lib/admin/shape'
import { audit } from '@/lib/audit'
import { AuthError, requireUser } from '@/lib/auth/rbac'
import { schema } from '@/lib/db'
import { exportPayments } from '@/server/admin/queries'

export const dynamic = 'force-dynamic'

/** CSV export of payments with the same filters as /admin/tranzaksiyalar. */
export async function GET(req: NextRequest) {
  let adminId: string
  try {
    adminId = (await requireUser('super_admin')).id
  } catch (e) {
    if (e instanceof AuthError) return new NextResponse(null, { status: e.code === 'UNAUTHENTICATED' ? 401 : 403 })
    throw e
  }
  const sp = Object.fromEntries(req.nextUrl.searchParams)
  const date = (k: string) => {
    const v = pickString(sp[k], 10)
    return v && parseLocalDate(v) ? v : undefined
  }
  const f = {
    purpose: pickEnum(sp.purpose, schema.paymentPurpose.enumValues),
    provider: pickEnum(sp.provider, schema.paymentProvider.enumValues),
    status: pickEnum(sp.status, schema.paymentStatus.enumValues),
    from: date('from'),
    to: date('to'),
  }
  const rows = await exportPayments(f)
  await audit({ actorId: adminId, action: 'admin.export.payments', entityType: 'payment', metadata: { filters: f, rows: rows.length } })
  const csv = toCsv(
    ['id', 'created_at', 'paid_at', 'user_email', 'user_name', 'purpose', 'provider', 'status', 'amount_uzs', 'reference_id', 'provider_tx_id'],
    rows.map((r) => [r.id, r.createdAt, r.paidAt, r.userEmail, r.userName, r.purpose, r.provider, r.status, r.amount, r.referenceId, r.providerTxId]),
  )
  return new NextResponse(csv, {
    headers: {
      'Content-Type': 'text/csv; charset=utf-8',
      'Content-Disposition': `attachment; filename="payments-${new Date().toISOString().slice(0, 10)}.csv"`,
      'Cache-Control': 'private, no-store',
    },
  })
}
