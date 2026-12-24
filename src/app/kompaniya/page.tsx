import { Building2, CalendarDays, CheckCircle2, Clock, Eye, Handshake, MessageSquare } from 'lucide-react'
import Link from 'next/link'
import { AppointmentStatusBadge, ListingStatusBadge } from '@/components/company/status-badge'
import { ButtonLink } from '@/components/ui/button'
import { Card, CardBody, CardHeader, EmptyState, PageHeader, Stat } from '@/components/ui/card'
import { fmt, formatDateTime, formatMoneyShort, formatNumber } from '@/lib/format'
import { getLocale, getT } from '@/lib/i18n/server'
import { getCompanyPage } from '@/server/company/context'
import { getDashboard } from '@/server/company/queries'

export default async function CompanyDashboardPage() {
  const { user, orgState } = await getCompanyPage()
  const [t, locale, d] = await Promise.all([getT(), getLocale(), getDashboard(user.id)])
  const c = t.company
  return (
    <>
      <PageHeader
        title={c.dashboard.title}
        description={c.dashboard.description}
        actions={orgState === 'active' ? <ButtonLink href="/kompaniya/elonlar/yangi">{c.nav.newListing}</ButtonLink> : null}
      />
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Stat label={c.dashboard.active} value={formatNumber(d.active)} icon={<Building2 />} />
        <Stat label={c.dashboard.pending} value={formatNumber(d.pending)} icon={<Clock />} />
        <Stat label={c.dashboard.sold} value={formatNumber(d.sold)} icon={<CheckCircle2 />} />
        <Stat label={c.dashboard.views} value={formatNumber(d.views)} icon={<Eye />} />
        <Stat label={c.dashboard.appointmentsWeek} value={formatNumber(d.appointmentsWeek)} icon={<CalendarDays />} />
        <Stat label={c.dashboard.inquiries30d} value={formatNumber(d.inquiries30d)} icon={<MessageSquare />} />
        <Stat
          label={c.dashboard.deals}
          value={formatNumber(d.deals)}
          hint={fmt(c.dashboard.dealsHint, { n: d.dealsCompleted })}
          icon={<Handshake />}
        />
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader
            title={c.dashboard.recentListings}
            action={
              <Link href="/kompaniya/elonlar" className="text-sm font-medium text-brand-600 hover:underline dark:text-brand-200">
                {c.dashboard.viewAll}
              </Link>
            }
          />
          <CardBody className="p-0">
            {d.recent.length === 0 ? (
              <div className="p-5">
                <EmptyState
                  title={c.dashboard.noListings}
                  text={c.dashboard.noListingsText}
                  action={orgState === 'active' ? <ButtonLink href="/kompaniya/elonlar/yangi">{c.nav.newListing}</ButtonLink> : undefined}
                />
              </div>
            ) : (
              <ul className="divide-y divide-border">
                {d.recent.map((p) => (
                  <li key={p.id} className="flex items-center justify-between gap-3 px-5 py-3">
                    <div className="min-w-0">
                      <Link href={`/kompaniya/elonlar/${p.id}`} className="block truncate font-medium hover:underline">
                        {p.title}
                      </Link>
                      <p className="text-sm text-muted">
                        {formatMoneyShort(p.price, locale)}
                        {p.dealType === 'rent' ? t.common.units.perMonth : ''} · <Eye className="inline size-3.5" aria-hidden />{' '}
                        <span className="sr-only">{c.dashboard.views}:</span> {formatNumber(p.viewsCount)}
                      </p>
                    </div>
                    <ListingStatusBadge status={p.status} label={t.common.status[p.status]} />
                  </li>
                ))}
              </ul>
            )}
          </CardBody>
        </Card>

        <Card>
          <CardHeader
            title={c.dashboard.upcomingAppointments}
            action={
              <Link href="/kompaniya/uchrashuvlar" className="text-sm font-medium text-brand-600 hover:underline dark:text-brand-200">
                {c.dashboard.viewAll}
              </Link>
            }
          />
          <CardBody className="p-0">
            {d.upcoming.length === 0 ? (
              <p className="p-5 text-sm text-muted">{c.dashboard.noAppointments}</p>
            ) : (
              <ul className="divide-y divide-border">
                {d.upcoming.map((a) => (
                  <li key={a.id} className="flex items-center justify-between gap-3 px-5 py-3">
                    <div className="min-w-0">
                      <p className="font-medium tabular-nums">{formatDateTime(a.scheduledAt, locale)}</p>
                      <p className="truncate text-sm text-muted">
                        {a.requesterName} · {a.propertyTitle}
                      </p>
                    </div>
                    <AppointmentStatusBadge status={a.status} label={c.appointments.statuses[a.status]} />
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
