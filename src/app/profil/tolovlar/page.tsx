import { Badge } from '@/components/ui/badge'
import { Card, CardHeader, EmptyState } from '@/components/ui/card'
import { Table, Td, Th } from '@/components/ui/table'
import { requirePageUser } from '@/lib/auth/rbac'
import { formatDateTime, formatMoney } from '@/lib/format'
import { getLocale, getT } from '@/lib/i18n/server'
import { listMyPayments } from '@/server/profile/queries'

export const metadata = { title: "To'lovlar tarixi" }
export const dynamic = 'force-dynamic'

const TONE = { pending: 'warning', paid: 'success', failed: 'danger', refunded: 'neutral' } as const

export default async function ProfilePaymentsPage() {
  const user = await requirePageUser()
  const [t, locale, rows] = await Promise.all([getT(), getLocale(), listMyPayments(user.id)])
  const p = t.profile.payments
  if (rows.length === 0) return <EmptyState title={p.empty} text={p.emptyText} />
  return (
    <Card>
      <CardHeader title={p.title} />
      <Table>
        <thead>
          <tr>
            <Th>{p.date}</Th>
            <Th>{p.purpose}</Th>
            <Th className="text-right">{p.amount}</Th>
            <Th>{p.provider}</Th>
            <Th>{p.status}</Th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.id}>
              <Td className="whitespace-nowrap tabular-nums">
                <time dateTime={(r.paidAt ?? r.createdAt).toISOString()}>{formatDateTime(r.paidAt ?? r.createdAt, locale)}</time>
              </Td>
              <Td>{p.purposes[r.purpose]}</Td>
              <Td className="text-right whitespace-nowrap tabular-nums">{formatMoney(r.amount, locale)}</Td>
              <Td>{p.providers[r.provider]}</Td>
              <Td>
                <Badge tone={TONE[r.status]}>{p.statuses[r.status]}</Badge>
              </Td>
            </tr>
          ))}
        </tbody>
      </Table>
    </Card>
  )
}
