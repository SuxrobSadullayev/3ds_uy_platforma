import { List, Map as MapIcon, SlidersHorizontal } from 'lucide-react'
import type { Metadata } from 'next'
import Link from 'next/link'
import { Suspense } from 'react'
import { SaveSearchButton } from '@/components/buyer/save-search-button'
import { CompareTray } from '@/components/catalog/compare-tray'
import { FilterForm } from '@/components/catalog/filter-form'
import { MapView } from '@/components/catalog/map-view'
import { Pagination } from '@/components/catalog/pagination'
import { PropertyCard } from '@/components/catalog/property-card'
import { SortSelect } from '@/components/catalog/sort-select'
import { EmptyState, PageHeader } from '@/components/ui/card'
import { ButtonLink } from '@/components/ui/button'
import { getCurrentUser } from '@/lib/auth/session'
import { activeFilterCount, catalogHref, filtersToSearchParams, parseCatalogFilters } from '@/lib/catalog/filters'
import { cn } from '@/lib/cn'
import { fmt, formatNumber } from '@/lib/format'
import { getT } from '@/lib/i18n/server'
import { catalogMapPoints, searchCatalog } from '@/server/properties/queries'

type SearchParams = Promise<Record<string, string | string[] | undefined>>

export async function generateMetadata(): Promise<Metadata> {
  const t = await getT()
  return { title: t.catalog.meta.title, description: t.catalog.meta.description, alternates: { canonical: '/mulklar' } }
}

export default async function CatalogPage({ searchParams }: { searchParams: SearchParams }) {
  const [t, user, sp] = await Promise.all([getT(), getCurrentUser(), searchParams])
  const filters = parseCatalogFilters(sp)
  const isMap = filters.view === 'map'
  const filterCount = activeFilterCount(filters)
  const sortHidden = [...filtersToSearchParams(filters, { sort: undefined, page: undefined }).entries()]

  const list = isMap ? null : await searchCatalog(filters, user?.id ?? null)
  const map = isMap ? await catalogMapPoints(filters) : null
  const total = list ? list.total : (map?.total ?? 0)

  const viewLink = (view: 'list' | 'map', Icon: typeof List, label: string) => (
    <Link
      href={catalogHref(filters, { view, page: undefined })}
      aria-current={(filters.view ?? 'list') === view ? 'page' : undefined}
      className={cn(
        'inline-flex h-10 items-center gap-1.5 px-3 text-sm font-medium',
        (filters.view ?? 'list') === view ? 'bg-brand-600 text-white' : 'bg-surface text-fg hover:bg-surface-2',
      )}
    >
      <Icon className="size-4" aria-hidden />
      {label}
    </Link>
  )

  return (
    <div className="mx-auto max-w-7xl px-4 py-8">
      <PageHeader title={t.catalog.title} description={t.catalog.subtitle} />
      <div className="grid gap-6 lg:grid-cols-[280px_1fr]">
        <aside aria-label={t.catalog.filters.title}>
          <details className="rounded-card border border-border bg-surface lg:hidden">
            <summary className="flex cursor-pointer items-center gap-2 px-4 py-3 font-medium">
              <SlidersHorizontal className="size-4" aria-hidden />
              {t.catalog.filters.title}
              {filterCount > 0 ? <span className="rounded-full bg-brand-600 px-2 text-xs text-white">{filterCount}</span> : null}
            </summary>
            <div className="border-t border-border p-4">
              <FilterForm filters={filters} t={t} idPrefix="m" />
            </div>
          </details>
          <div className="sticky top-20 hidden max-h-[calc(100dvh-6rem)] overflow-y-auto rounded-card border border-border bg-surface p-4 lg:block">
            <h2 className="mb-4 flex items-center gap-2 font-semibold">
              <SlidersHorizontal className="size-4" aria-hidden />
              {t.catalog.filters.title}
            </h2>
            <FilterForm filters={filters} t={t} idPrefix="d" />
          </div>
        </aside>

        <section aria-labelledby="catalog-results">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <h2 id="catalog-results" className="text-sm text-muted" aria-live="polite">
              {map?.truncated ? fmt(t.catalog.map.truncated, { n: formatNumber(total) }) : fmt(t.catalog.resultCount, { n: formatNumber(total) })}
            </h2>
            <div className="flex flex-wrap items-center gap-3">
              <Suspense fallback={null}>
                <SaveSearchButton />
              </Suspense>
              {isMap ? null : <SortSelect hidden={sortHidden} value={filters.sort ?? 'newest'} />}
              <nav aria-label={t.catalog.view.label} className="flex overflow-hidden rounded-lg border border-border">
                {viewLink('list', List, t.catalog.view.list)}
                {viewLink('map', MapIcon, t.catalog.view.map)}
              </nav>
            </div>
          </div>

          {map ? (
            map.points.length > 0 ? (
              <MapView points={map.points} />
            ) : (
              <EmptyState title={t.catalog.map.empty} text={t.catalog.map.emptyText} action={<ButtonLink href={catalogHref(filters, { view: undefined })} variant="outline">{t.catalog.view.list}</ButtonLink>} />
            )
          ) : list && list.items.length > 0 ? (
            <>
              <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
                {list.items.map((item, i) => (
                  <li key={item.id} className="flex">
                    <PropertyCard item={item} priority={i < 3} className="w-full" />
                  </li>
                ))}
              </ul>
              <Pagination filters={filters} page={list.page} pageCount={list.pageCount} t={t} />
            </>
          ) : (
            <EmptyState
              title={list && list.page > list.pageCount ? t.catalog.empty.pageOut : t.catalog.empty.title}
              text={t.catalog.empty.text}
              action={
                <ButtonLink href={list && list.page > list.pageCount ? catalogHref(filters, { page: undefined }) : '/mulklar'} variant="outline">
                  {list && list.page > list.pageCount ? t.catalog.empty.firstPage : t.common.actions.reset}
                </ButtonLink>
              }
            />
          )}
        </section>
      </div>
      <CompareTray />
    </div>
  )
}
