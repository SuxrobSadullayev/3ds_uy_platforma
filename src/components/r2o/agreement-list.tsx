import Link from 'next/link'
import { ButtonLink } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Card, CardBody, EmptyState } from '@/components/ui/card'
import { Table, Td, Th } from '@/components/ui/table'
import { fmt, formatDate, formatMoney } from '@/lib/format'
import { getLocale, getT } from '@/lib/i18n/server'
import { buyoutAfter } from '@/lib/r2o/schedule'
import type { tenantAgreements } from '@/server/r2o/queries'
import { R2O_STATUS_TONE } from './tones'

type Row = Awaited<ReturnType<typeof tenantAgreements>>[number]

/** Server component: agreements table for the tenant ("mening") or seller ("shartnomalar") view. */
export async function R2oAgreementList({ rows, perspective }: { rows: Row[]; perspective: 'tenant' | 'seller' }) {
  const [t, locale] = await Promise.all([getT(), getLocale()])
  const l = t.r2o.list
  if (rows.length === 0) {
    return (
      <EmptyState
        title={l.empty}
        text={perspective === 'tenant' ? l.tenantEmptyText : undefined}
        action={perspective === 'tenant' ? <ButtonLink href="/rent-to-own">{l.browse}</ButtonLink> : undefined}
      />
    )
  }
  return (
    <Card>
      <CardBody className="p-0">
        <Table>
          <thead>
            <tr>
              <Th>{l.property}</Th>
              <Th className="hidden sm:table-cell">{perspective === 'tenant' ? l.seller : l.tenant}</Th>
              <Th>{l.status}</Th>
              <Th className="text-right">{l.progress}</Th>
              <Th className="hidden md:table-cell">{l.nextDue}</Th>
              <Th className="hidden text-right lg:table-cell">{t.r2o.detail.remaining}</Th>
            </tr>
          </thead>
          <tbody>
            {rows.map(({ agreement: a, propertyTitle, tenantName, sellerName, paidCount, overdueCount, nextDue }) => (
              <tr key={a.id}>
                <Td>
                  <Link href={`/rent-to-own/${a.id}`} className="font-medium text-brand-600 hover:underline dark:text-brand-200">
                    {propertyTitle}
                  </Link>
                  <p className="text-xs text-muted">{fmt(t.r2o.landing.perMonth, { amount: formatMoney(a.monthlyPayment, locale) })}</p>
                </Td>
                <Td className="hidden sm:table-cell">{perspective === 'tenant' ? sellerName : tenantName}</Td>
                <Td>
                  <Badge tone={R2O_STATUS_TONE[a.status]}>{t.r2o.status[a.status]}</Badge>
                  {overdueCount > 0 ? (
                    <Badge tone="danger" className="ml-1">
                      {fmt(l.overdue, { n: overdueCount })}
                    </Badge>
                  ) : null}
                </Td>
                <Td className="text-right tabular-nums">
                  {paidCount} / {a.termMonths}
                </Td>
                <Td className="hidden whitespace-nowrap md:table-cell">{nextDue && (a.status === 'active' || a.status === 'extended') ? formatDate(nextDue, locale) : '—'}</Td>
                <Td className="hidden text-right whitespace-nowrap lg:table-cell">{formatMoney(buyoutAfter(a.lockedPrice, a.monthlyPayment, a.equityPercent, paidCount), locale)}</Td>
              </tr>
            ))}
          </tbody>
        </Table>
      </CardBody>
    </Card>
  )
}
