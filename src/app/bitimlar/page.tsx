import Link from 'next/link'
import { DealStatusBadge } from '@/components/deals/deal-status-badge'
import { Card, EmptyState, PageHeader } from '@/components/ui/card'
import { ButtonLink } from '@/components/ui/button'
import { Table, Td, Th } from '@/components/ui/table'
import { requirePageUser } from '@/lib/auth/rbac'
import { formatDate, formatMoney } from '@/lib/format'
import { getLocale, getT } from '@/lib/i18n/server'
import { listMyDeals } from '@/server/deals/queries'
import { dealNumber } from '@/server/deals/service'

export const metadata = { title: 'Bitimlar' }

export default async function DealsPage() {
  const user = await requirePageUser()
  const [t, locale, deals] = await Promise.all([getT(), getLocale(), listMyDeals(user.id)])
  const d = t.deals
  return (
    <>
      <PageHeader title={d.title} description={d.description} />
      {deals.length === 0 ? (
        <EmptyState title={d.empty.title} text={d.empty.text} action={<ButtonLink href="/mulklar">{t.common.nav.catalog}</ButtonLink>} />
      ) : (
        <Card>
          <Table>
            <thead>
              <tr>
                <Th>{d.table.number}</Th>
                <Th>{d.table.property}</Th>
                <Th>{d.table.role}</Th>
                <Th className="text-right">{d.table.amount}</Th>
                <Th>{d.table.status}</Th>
                <Th>{d.table.date}</Th>
              </tr>
            </thead>
            <tbody>
              {deals.map(({ deal, propertyTitle, propertyRegion, role }) => (
                <tr key={deal.id}>
                  <Td>
                    <Link href={`/bitimlar/${deal.id}`} className="font-mono font-medium text-brand-600 hover:underline dark:text-brand-200">
                      {dealNumber(deal.id)}
                    </Link>
                  </Td>
                  <Td>
                    <div className="font-medium">{propertyTitle}</div>
                    <div className="text-xs text-muted">{propertyRegion}</div>
                  </Td>
                  <Td>{d.roles[role]}</Td>
                  <Td className="text-right tabular-nums">{formatMoney(deal.amount, locale)}</Td>
                  <Td>
                    <DealStatusBadge status={deal.status} label={d.status[deal.status]} />
                  </Td>
                  <Td className="whitespace-nowrap">{formatDate(deal.createdAt, locale)}</Td>
                </tr>
              ))}
            </tbody>
          </Table>
        </Card>
      )}
    </>
  )
}
