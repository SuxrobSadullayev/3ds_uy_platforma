import { SavedSearchActions } from '@/components/buyer/saved-search-actions'
import { searchSummary } from '@/components/buyer/search-summary'
import { Badge } from '@/components/ui/badge'
import { ButtonLink } from '@/components/ui/button'
import { Card, EmptyState, PageHeader } from '@/components/ui/card'
import { requirePageUser } from '@/lib/auth/rbac'
import { catalogHref } from '@/lib/catalog/filters'
import { fmt, formatDate, formatDateTime } from '@/lib/format'
import { getLocale, getT } from '@/lib/i18n/server'
import { savedFilters } from '@/server/buyer/filters'
import { listSavedSearches } from '@/server/buyer/queries'

export const metadata = { title: 'Saqlangan qidiruvlar' }

export default async function SavedSearchesPage() {
  const user = await requirePageUser('buyer')
  const [t, locale, searches] = await Promise.all([getT(), getLocale(), listSavedSearches(user.id)])
  const s = t.buyer.searches
  return (
    <>
      <PageHeader title={s.title} description={s.subtitle} />
      {searches.length === 0 ? (
        <EmptyState title={s.empty} text={s.emptyText} action={<ButtonLink href="/mulklar">{s.openCatalog}</ButtonLink>} />
      ) : (
        <ul className="flex flex-col gap-4">
          {searches.map((row) => {
            const filters = savedFilters(row.filters)
            return (
              <li key={row.id}>
                <Card className="flex flex-col gap-4 p-5 sm:flex-row sm:items-start sm:justify-between">
                  <div className="min-w-0">
                    <h2 className="font-semibold">{row.name}</h2>
                    <ul className="mt-2 flex flex-wrap gap-1.5" aria-label={t.common.actions.filter}>
                      {searchSummary(filters, t, locale).map((chip) => (
                        <li key={chip}>
                          <Badge>{chip}</Badge>
                        </li>
                      ))}
                    </ul>
                    <p className="mt-2 text-xs text-muted">
                      {fmt(s.createdAt, { date: formatDate(row.createdAt, locale) })}
                      {row.lastNotifiedAt ? ` · ${fmt(s.lastChecked, { date: formatDateTime(row.lastNotifiedAt, locale) })}` : null}
                    </p>
                  </div>
                  <SavedSearchActions id={row.id} name={row.name} href={catalogHref(filters, { sort: 'newest' })} notify={row.notify} />
                </Card>
              </li>
            )
          })}
        </ul>
      )}
    </>
  )
}
