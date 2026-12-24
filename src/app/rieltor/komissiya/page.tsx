import Link from 'next/link'
import { DEAL_STATUS_TONE } from '@/components/realtor/tones'
import { Badge } from '@/components/ui/badge'
import { Card, CardBody, CardHeader, EmptyState, PageHeader, Stat } from '@/components/ui/card'
import { Table, Td, Th } from '@/components/ui/table'
import { requirePageUser } from '@/lib/auth/rbac'
import { formatDate, formatMoney, formatMoneyShort } from '@/lib/format'
import { getLocale, getT } from '@/lib/i18n/server'
import { commissionTotals, monthlyClosed, realtorDeals } from '@/server/realtor/queries'

export const metadata = { title: 'Komissiya' }

export default async function CommissionPage() {
  const user = await requirePageUser('realtor')
  const [t, locale, totals, months, deals] = await Promise.all([getT(), getLocale(), commissionTotals(user.id), monthlyClosed(user.id), realtorDeals(user.id)])
  const c = t.realtor.commission
  return (
    <>
      <PageHeader title={c.title} description={c.subtitle} />
      <div className="grid gap-4 sm:grid-cols-3">
        <Stat label={c.earned} value={formatMoneyShort(totals.earned, locale)} />
        <Stat label={c.pipeline} value={formatMoneyShort(totals.pipeline, locale)} />
        <Stat label={c.thisMonth} value={formatMoneyShort(totals.earnedThisMonth, locale)} />
      </div>
      <Card className="mt-6">
        <CardHeader title={c.monthly} />
        <CardBody className="p-0">
          {months.length === 0 ? (
            <div className="p-5">
              <EmptyState title={c.empty} />
            </div>
          ) : (
            <Table>
              <thead>
                <tr>
                  <Th>{c.month}</Th>
                  <Th className="text-right">{c.deals}</Th>
                  <Th className="text-right">{c.volume}</Th>
                  <Th className="text-right">{c.amount}</Th>
                </tr>
              </thead>
              <tbody>
                {[...months].reverse().map((m) => (
                  <tr key={m.month}>
                    <Td className="tabular-nums">{m.month}</Td>
                    <Td className="text-right tabular-nums">{m.deals}</Td>
                    <Td className="text-right whitespace-nowrap">{formatMoney(m.volume, locale)}</Td>
                    <Td className="text-right whitespace-nowrap font-medium">{formatMoney(m.commission, locale)}</Td>
                  </tr>
                ))}
              </tbody>
            </Table>
          )}
        </CardBody>
      </Card>
      <Card className="mt-6">
        <CardHeader title={c.list} />
        <CardBody className="p-0">
          {deals.length === 0 ? (
            <div className="p-5">
              <EmptyState title={c.empty} />
            </div>
          ) : (
            <Table>
              <thead>
                <tr>
                  <Th>{c.property}</Th>
                  <Th>{c.status}</Th>
                  <Th className="text-right">{c.dealAmount}</Th>
                  <Th className="text-right">{c.amount}</Th>
                  <Th className="hidden sm:table-cell">{c.date}</Th>
                </tr>
              </thead>
              <tbody>
                {deals.map((d) => (
                  <tr key={d.id}>
                    <Td>
                      <Link href={`/mulklar/${d.propertyId}`} className="hover:underline">
                        {d.propertyTitle}
                      </Link>
                    </Td>
                    <Td>
                      <Badge tone={DEAL_STATUS_TONE[d.status]}>{c.dealStatus[d.status]}</Badge>
                    </Td>
                    <Td className="text-right whitespace-nowrap">{formatMoney(d.amount, locale)}</Td>
                    <Td className="text-right whitespace-nowrap font-medium">{formatMoney(d.realtorCommissionAmount, locale)}</Td>
                    <Td className="hidden whitespace-nowrap text-muted sm:table-cell">{formatDate(d.completedAt ?? d.createdAt, locale)}</Td>
                  </tr>
                ))}
              </tbody>
            </Table>
          )}
        </CardBody>
      </Card>
    </>
  )
}
