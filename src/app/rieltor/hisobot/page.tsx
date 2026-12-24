import { Download } from 'lucide-react'
import Link from 'next/link'
import { Card, CardBody, CardHeader, EmptyState, PageHeader, Stat } from '@/components/ui/card'
import { Table, Td, Th } from '@/components/ui/table'
import { requirePageUser } from '@/lib/auth/rbac'
import { formatMoney, formatMoneyShort, formatNumber } from '@/lib/format'
import { getLocale, getT } from '@/lib/i18n/server'
import { conversionRate } from '@/lib/realtor/csv'
import { assignedProperties, clientStatusCounts, monthlyClosed } from '@/server/realtor/queries'

export const metadata = { title: 'Hisobot' }

export default async function ReportsPage() {
  const user = await requirePageUser('realtor')
  const [t, locale, months, counts, props] = await Promise.all([getT(), getLocale(), monthlyClosed(user.id), clientStatusCounts(user.id), assignedProperties(user.id)])
  const r = t.realtor
  const rp = r.reports
  const conv = conversionRate(counts.won, counts.lost)
  const closed = months.reduce((s, m) => s + m.deals, 0)
  const volume = months.reduce((s, m) => s + m.volume, 0)
  const maxDeals = Math.max(1, ...months.map((m) => m.deals))
  const top = [...props].sort((a, b) => b.inquiries - a.inquiries || b.viewsCount - a.viewsCount).slice(0, 10)
  const totalClients = counts.lead + counts.active + counts.won + counts.lost
  return (
    <>
      <PageHeader
        title={rp.title}
        description={rp.subtitle}
        actions={
          <a href="/rieltor/hisobot/eksport" download className="inline-flex h-10 items-center gap-2 rounded-lg border border-border bg-surface px-4 text-sm font-medium hover:bg-surface-2">
            <Download className="size-4" aria-hidden />
            {rp.export}
          </a>
        }
      />
      <div className="grid gap-4 sm:grid-cols-3">
        <Stat label={rp.conversion} value={conv === null ? '—' : `${formatNumber(conv * 100, 1)}%`} hint={rp.conversionHint} />
        <Stat label={rp.closed12} value={closed} />
        <Stat label={rp.volume12} value={formatMoneyShort(volume, locale)} />
      </div>
      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader title={rp.monthly} />
          <CardBody>
            {months.length === 0 ? (
              <EmptyState title={rp.empty} />
            ) : (
              <ul className="flex flex-col gap-2">
                {months.map((m) => (
                  <li key={m.month} className="grid grid-cols-[4.5rem_1fr_auto] items-center gap-3 text-sm">
                    <span className="tabular-nums text-muted">{m.month}</span>
                    <span className="h-3 rounded-full bg-surface-2" aria-hidden>
                      <span className="block h-3 rounded-full bg-brand-600" style={{ width: `${(m.deals / maxDeals) * 100}%` }} />
                    </span>
                    <span className="tabular-nums">
                      {m.deals} · {formatMoneyShort(m.volume, locale)}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </CardBody>
        </Card>
        <Card>
          <CardHeader title={rp.funnel} />
          <CardBody>
            <dl className="grid grid-cols-2 gap-4 sm:grid-cols-4">
              {(['lead', 'active', 'won', 'lost'] as const).map((s) => (
                <div key={s}>
                  <dt className="text-sm text-muted">{r.status[s]}</dt>
                  <dd className="text-xl font-semibold tabular-nums">{counts[s]}</dd>
                  <dd className="text-xs text-muted">{totalClients ? `${formatNumber((counts[s] / totalClients) * 100, 0)}%` : '—'}</dd>
                </div>
              ))}
            </dl>
          </CardBody>
        </Card>
      </div>
      <Card className="mt-6">
        <CardHeader title={rp.topProperties} description={rp.topHint} />
        <CardBody className="p-0">
          {top.length === 0 ? (
            <div className="p-5">
              <EmptyState title={rp.empty} />
            </div>
          ) : (
            <Table>
              <thead>
                <tr>
                  <Th>{r.listings.property}</Th>
                  <Th className="text-right">{r.listings.views}</Th>
                  <Th className="text-right">{r.listings.inquiries}</Th>
                  <Th className="hidden text-right sm:table-cell">{r.listings.price}</Th>
                </tr>
              </thead>
              <tbody>
                {top.map((p) => (
                  <tr key={p.id}>
                    <Td>
                      <Link href={`/mulklar/${p.id}`} className="hover:underline">
                        {p.title}
                      </Link>
                    </Td>
                    <Td className="text-right tabular-nums">{formatNumber(p.viewsCount, 0)}</Td>
                    <Td className="text-right tabular-nums">{formatNumber(p.inquiries, 0)}</Td>
                    <Td className="hidden text-right whitespace-nowrap sm:table-cell">{formatMoney(p.price, locale)}</Td>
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
