import { Bookmark, CalendarClock, Heart, MessageSquare } from 'lucide-react'
import Link from 'next/link'
import { RecommendationGrid } from '@/components/buyer/recommendation-grid'
import { AppointmentStatusBadge } from '@/components/buyer/appointment-status-badge'
import { PropertyCard } from '@/components/catalog/property-card'
import { ButtonLink } from '@/components/ui/button'
import { Card, CardBody, CardHeader, EmptyState, PageHeader, Stat } from '@/components/ui/card'
import { requirePageUser } from '@/lib/auth/rbac'
import { fmt, formatDateTime } from '@/lib/format'
import { getLocale, getT } from '@/lib/i18n/server'
import { countFavorites, getRecentViewIds, getRecommendations, getUpcomingAppointments, listSavedSearches } from '@/server/buyer/queries'
import { unreadMessagesCount } from '@/server/chat/queries'
import { getCatalogItems } from '@/server/properties/queries'

export default async function BuyerDashboardPage() {
  const user = await requirePageUser('buyer')
  const [t, locale] = await Promise.all([getT(), getLocale()])
  const [recs, recentIds, upcoming, unread, favorites, searches] = await Promise.all([
    getRecommendations(user.id, 4),
    getRecentViewIds(user.id, 4),
    getUpcomingAppointments(user.id, 5),
    unreadMessagesCount(user.id),
    countFavorites(user.id),
    listSavedSearches(user.id),
  ])
  const [recItems, recentItems] = await Promise.all([
    getCatalogItems(recs.items.map((r) => r.id), user.id),
    getCatalogItems(recentIds, user.id),
  ])
  const d = t.buyer.dashboard

  return (
    <>
      <PageHeader title={d.title} description={fmt(d.greeting, { name: user.fullName })} />

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Link href="/xabarlar" className="rounded-card focus-visible:outline-2">
          <Stat label={d.unreadMessages} value={unread} icon={<MessageSquare />} />
        </Link>
        <Link href="/sevimlilar" className="rounded-card focus-visible:outline-2">
          <Stat label={d.favorites} value={favorites} icon={<Heart />} />
        </Link>
        <Link href="/xaridor/qidiruvlar" className="rounded-card focus-visible:outline-2">
          <Stat label={d.savedSearches} value={searches.length} icon={<Bookmark />} />
        </Link>
        <Link href="/xaridor/uchrashuvlar" className="rounded-card focus-visible:outline-2">
          <Stat label={d.upcoming} value={upcoming.length} icon={<CalendarClock />} />
        </Link>
      </div>

      <section className="mt-8" aria-labelledby="recs-title">
        <div className="mb-4 flex items-end justify-between gap-4">
          <div>
            <h2 id="recs-title" className="text-xl font-semibold">
              {d.recommendations}
            </h2>
            <p className="text-sm text-muted">{recs.coldStart ? t.buyer.match.coldStart : d.recommendationsHint}</p>
          </div>
          <ButtonLink href="/xaridor/tavsiyalar" variant="outline" size="sm">
            {d.seeAll}
          </ButtonLink>
        </div>
        {recItems.length > 0 ? (
          <RecommendationGrid recs={recs.items} items={recItems} t={t} />
        ) : (
          <EmptyState title={t.buyer.match.empty} text={t.buyer.match.emptyText} action={<ButtonLink href="/mulklar">{d.browseCatalog}</ButtonLink>} />
        )}
      </section>

      <div className="mt-8 grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-1">
          <CardHeader
            title={d.upcoming}
            action={
              <Link href="/xaridor/uchrashuvlar" className="text-sm text-brand-600 hover:underline dark:text-brand-200">
                {d.seeAll}
              </Link>
            }
          />
          <CardBody>
            {upcoming.length === 0 ? (
              <p className="text-sm text-muted">{d.noUpcoming}</p>
            ) : (
              <ul className="flex flex-col gap-3">
                {upcoming.map((a) => (
                  <li key={a.id} className="flex flex-col gap-1 border-b border-border pb-3 last:border-0 last:pb-0">
                    <Link href={`/mulklar/${a.propertyId}`} className="font-medium hover:underline">
                      {a.propertyTitle}
                    </Link>
                    <span className="flex flex-wrap items-center gap-2 text-sm text-muted">
                      <time dateTime={a.scheduledAt.toISOString()}>{formatDateTime(a.scheduledAt, locale)}</time>
                      <AppointmentStatusBadge status={a.status} label={t.buyer.appointments.statuses[a.status]} />
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </CardBody>
        </Card>

        <section className="lg:col-span-2" aria-labelledby="recent-title">
          <h2 id="recent-title" className="mb-4 text-xl font-semibold">
            {d.recentViews}
          </h2>
          {recentItems.length === 0 ? (
            <EmptyState title={d.noRecentViews} action={<ButtonLink href="/mulklar" variant="outline">{d.browseCatalog}</ButtonLink>} />
          ) : (
            <ul className="grid gap-5 sm:grid-cols-2">
              {recentItems.map((item) => (
                <li key={item.id}>
                  <PropertyCard item={item} />
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </>
  )
}
