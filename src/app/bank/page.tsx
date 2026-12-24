import Link from 'next/link'
import { MORTGAGE_STATUS_TONE } from '@/components/bank/tones'
import { Badge } from '@/components/ui/badge'
import { ButtonLink } from '@/components/ui/button'
import { Card, CardBody, CardHeader, EmptyState, PageHeader, Stat } from '@/components/ui/card'
import { fmt, formatDate, formatMoney, formatMoneyShort, formatNumber } from '@/lib/format'
import { getLocale, getT } from '@/lib/i18n/server'
import { MORTGAGE_STATUSES } from '@/lib/mortgage/rules'
import { bankStats, listApplications } from '@/server/bank/queries'
import { activeBankContext } from '@/server/bank/context'

export const metadata = { title: 'Bank kabineti' }

export default async function BankDashboard() {
  const ctx = await activeBankContext()
  if (!ctx) return null
  const [t, locale, stats, recent] = await Promise.all([getT(), getLocale(), bankStats(ctx.org.id), listApplications(ctx.org.id)])
  const d = t.bank.dashboard
  const hours = stats.avgProcessingHours
  const avg = hours === null ? '—' : hours < 48 ? fmt(d.hours, { n: formatNumber(hours, 1) }) : fmt(d.days, { n: formatNumber(hours / 24, 1) })
  return (
    <>
      <PageHeader title={d.title} description={d.subtitle} />
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Stat label={d.total} value={stats.total} hint={`${d.newApps}: ${stats.counts.submitted}`} />
        <Stat label={d.approvalRate} value={stats.approvalRate === null ? '—' : `${formatNumber(stats.approvalRate * 100, 1)}%`} hint={d.approvalHint} />
        <Stat label={d.volume} value={formatMoneyShort(stats.approvedVolume, locale)} />
        <Stat label={d.avgTime} value={avg} />
      </div>
      <div className="mt-6 grid gap-6 lg:grid-cols-[20rem_1fr]">
        <Card className="h-fit">
          <CardHeader title={d.byStatus} />
          <CardBody>
            <ul className="flex flex-col gap-2">
              {MORTGAGE_STATUSES.map((s) => (
                <li key={s} className="flex items-center justify-between text-sm">
                  <Link href={`/bank/arizalar?status=${s}`} className="hover:underline">
                    {t.bank.status[s]}
                  </Link>
                  <Badge tone={MORTGAGE_STATUS_TONE[s]}>{stats.counts[s]}</Badge>
                </li>
              ))}
            </ul>
          </CardBody>
        </Card>
        <Card>
          <CardHeader title={d.recent} action={<ButtonLink href="/bank/arizalar" variant="outline" size="sm">{d.all}</ButtonLink>} />
          <CardBody>
            {recent.length === 0 ? (
              <EmptyState title={t.bank.apps.empty} />
            ) : (
              <ul className="divide-y divide-border">
                {recent.slice(0, 8).map((a) => (
                  <li key={a.id} className="flex flex-wrap items-center justify-between gap-2 py-3 text-sm">
                    <div>
                      <Link href={`/bank/arizalar/${a.id}`} className="font-medium hover:underline">
                        {a.applicantName}
                      </Link>
                      <p className="text-muted">
                        {a.productName} · {formatMoney(a.propertyPrice - a.downPayment, locale)}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <Badge tone={MORTGAGE_STATUS_TONE[a.status]}>{t.bank.status[a.status]}</Badge>
                      <span className="text-muted">{formatDate(a.createdAt, locale)}</span>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </CardBody>
        </Card>
      </div>
    </>
  )
}
