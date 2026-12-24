import { Building2, CalendarClock, Users, Wallet } from 'lucide-react'
import Link from 'next/link'
import { ButtonLink } from '@/components/ui/button'
import { Card, CardBody, CardHeader, EmptyState, PageHeader, Stat } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { requirePageUser } from '@/lib/auth/rbac'
import { fmt, formatDateTime, formatMoneyShort } from '@/lib/format'
import { getLocale, getT } from '@/lib/i18n/server'
import { assignmentCount, clientStatusCounts, commissionTotals, upcomingInteractions } from '@/server/realtor/queries'

export const metadata = { title: 'Rieltor kabineti' }

export default async function RealtorDashboard() {
  const user = await requirePageUser('realtor')
  const [t, locale, counts, listings, totals, upcoming] = await Promise.all([
    getT(),
    getLocale(),
    clientStatusCounts(user.id),
    assignmentCount(user.id),
    commissionTotals(user.id),
    upcomingInteractions(user.id, 8),
  ])
  const r = t.realtor
  const totalClients = counts.lead + counts.active + counts.won + counts.lost
  return (
    <>
      <PageHeader title={r.dashboard.title} description={r.dashboard.subtitle} />
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Stat label={r.dashboard.clients} value={totalClients} hint={fmt(r.dashboard.leadsHint, { n: counts.lead })} icon={<Users />} />
        <Stat label={r.dashboard.listings} value={listings} icon={<Building2 />} />
        <Stat label={r.dashboard.earnedMonth} value={formatMoneyShort(totals.earnedThisMonth, locale)} icon={<Wallet />} />
        <Stat label={r.dashboard.pipeline} value={formatMoneyShort(totals.pipeline, locale)} icon={<CalendarClock />} />
      </div>
      <Card className="mt-6">
        <CardHeader title={r.dashboard.upcoming} action={<ButtonLink href="/rieltor/taqvim" variant="outline" size="sm">{r.dashboard.allCalendar}</ButtonLink>} />
        <CardBody>
          {upcoming.length === 0 ? (
            <EmptyState title={r.dashboard.upcomingEmpty} />
          ) : (
            <ul className="divide-y divide-border">
              {upcoming.map((i) => (
                <li key={i.id} className="flex flex-wrap items-center justify-between gap-2 py-3">
                  <div>
                    <Link href={`/rieltor/mijozlar/${i.clientId}`} className="font-medium hover:underline">
                      {i.clientName}
                    </Link>
                    <p className="text-sm text-muted">{i.note}</p>
                  </div>
                  <div className="flex items-center gap-2 text-sm">
                    <Badge tone="brand">{r.kinds[i.kind]}</Badge>
                    <time dateTime={i.at.toISOString()} className="tabular-nums text-muted">
                      {formatDateTime(i.at, locale)}
                    </time>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </CardBody>
      </Card>
    </>
  )
}
