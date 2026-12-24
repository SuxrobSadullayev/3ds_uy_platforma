import { CalendarClock, CheckCircle2, FileEdit, Radio } from 'lucide-react'
import Link from 'next/link'
import { OperatorAuctionTable } from '@/components/operator/auction-table'
import { ButtonLink } from '@/components/ui/button'
import { Card, CardBody, CardHeader, EmptyState, PageHeader, Stat } from '@/components/ui/card'
import { requirePageUser } from '@/lib/auth/rbac'
import { fmt, formatDateTime, formatMoney } from '@/lib/format'
import { getLocale, getT } from '@/lib/i18n/server'
import { listManagedAuctions } from '@/server/auctions/queries'

export const dynamic = 'force-dynamic'

export default async function OperatorDashboard() {
  const user = await requirePageUser('state_operator')
  const [t, locale, rows] = await Promise.all([getT(), getLocale(), listManagedAuctions(user)])
  const d = t.operator.dashboard
  const count = (s: string) => rows.filter((r) => r.status === s).length
  const awaiting = rows.filter((r) => r.status === 'ended')
  return (
    <>
      <PageHeader title={d.title} description={d.subtitle} actions={<ButtonLink href="/davlat-operator/yangi">{d.create}</ButtonLink>} />
      <div className="mb-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Stat label={d.live} value={count('live')} icon={<Radio />} />
        <Stat label={d.scheduled} value={count('scheduled')} icon={<CalendarClock />} />
        <Stat label={d.awaiting} value={awaiting.length} icon={<CheckCircle2 />} />
        <Stat label={d.drafts} value={count('draft')} icon={<FileEdit />} />
      </div>
      <Card className="mb-6">
        <CardHeader title={d.awaitingTitle} />
        <CardBody>
          {awaiting.length === 0 ? (
            <p className="text-sm text-muted">{d.awaitingEmpty}</p>
          ) : (
            <ul className="divide-y divide-border">
              {awaiting.map((a) => (
                <li key={a.id} className="flex flex-wrap items-center justify-between gap-2 py-2 text-sm">
                  <Link href={`/davlat-operator/auktsionlar/${a.id}`} className="font-medium text-brand-600 hover:underline dark:text-brand-200">
                    {fmt(t.auction.card.lot, { n: a.lotNumber })} — {a.title}
                  </Link>
                  <span className="text-muted tabular-nums">
                    {formatMoney(a.currentPrice, locale)} · {formatDateTime(a.endsAt, locale)}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </CardBody>
      </Card>
      <h2 className="mb-3 text-lg font-semibold">{d.recent}</h2>
      {rows.length === 0 ? (
        <EmptyState title={t.operator.list.empty} text={t.operator.list.emptyText} action={<ButtonLink href="/davlat-operator/yangi">{d.create}</ButtonLink>} />
      ) : (
        <Card>
          <OperatorAuctionTable rows={rows.slice(0, 10)} t={t} locale={locale} />
        </Card>
      )}
    </>
  )
}
