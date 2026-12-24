import Image from 'next/image'
import Link from 'next/link'
import { ListingActions } from '@/components/company/listing-actions'
import { ListingStatusBadge } from '@/components/company/status-badge'
import { ButtonLink } from '@/components/ui/button'
import { Card, EmptyState, PageHeader } from '@/components/ui/card'
import { Table, Td, Th } from '@/components/ui/table'
import { cn } from '@/lib/cn'
import { fmt, formatDate, formatMoney, formatNumber } from '@/lib/format'
import { getLocale, getT } from '@/lib/i18n/server'
import { getCompanyPage } from '@/server/company/context'
import { listListings } from '@/server/company/queries'

const STATUSES = ['draft', 'pending', 'active', 'rejected', 'sold', 'archived'] as const
type Status = (typeof STATUSES)[number]

export default async function CompanyListingsPage({ searchParams }: { searchParams: Promise<{ status?: string }> }) {
  const { user, orgState } = await getCompanyPage()
  const sp = await searchParams
  const status = STATUSES.find((s) => s === sp.status) as Status | undefined
  const [t, locale, rows] = await Promise.all([getT(), getLocale(), listListings(user.id, status)])
  const c = t.company
  const canWrite = orgState === 'active'

  return (
    <>
      <PageHeader
        title={c.listings.title}
        description={c.listings.description}
        actions={canWrite ? <ButtonLink href="/kompaniya/elonlar/yangi">{c.nav.newListing}</ButtonLink> : null}
      />
      <nav aria-label={c.listings.filterLabel} className="mb-4 flex flex-wrap gap-2">
        {[undefined, ...STATUSES].map((s) => {
          const active = s === status
          return (
            <Link
              key={s ?? 'all'}
              href={s ? `/kompaniya/elonlar?status=${s}` : '/kompaniya/elonlar'}
              aria-current={active ? 'page' : undefined}
              className={cn(
                'rounded-full border px-3 py-1 text-sm',
                active ? 'border-brand-600 bg-brand-600 text-white' : 'border-border bg-surface text-fg hover:bg-surface-2',
              )}
            >
              {s ? t.common.status[s] : c.listings.all}
            </Link>
          )
        })}
      </nav>

      {rows.length === 0 ? (
        <EmptyState
          title={status ? c.listings.emptyFiltered : c.listings.empty}
          text={status ? undefined : c.dashboard.noListingsText}
          action={canWrite && !status ? <ButtonLink href="/kompaniya/elonlar/yangi">{c.nav.newListing}</ButtonLink> : undefined}
        />
      ) : (
        <Card>
          <Table>
            <thead>
              <tr>
                <Th>{c.listings.cols.listing}</Th>
                <Th className="hidden md:table-cell">{c.listings.cols.type}</Th>
                <Th>{c.listings.cols.price}</Th>
                <Th>{c.listings.cols.status}</Th>
                <Th className="hidden lg:table-cell">{c.listings.cols.views}</Th>
                <Th className="hidden lg:table-cell">{c.listings.cols.updated}</Th>
                <Th className="text-right">{c.listings.cols.actions}</Th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.id}>
                  <Td>
                    <div className="flex items-center gap-3">
                      <div className="relative hidden size-14 shrink-0 overflow-hidden rounded-lg bg-surface-2 sm:block">
                        {r.cover ? (
                          <Image src={r.cover} alt="" fill sizes="56px" className="object-cover" unoptimized />
                        ) : (
                          <span className="flex h-full items-center justify-center text-center text-[10px] text-muted">{c.listings.noImage}</span>
                        )}
                      </div>
                      <div className="min-w-0">
                        {r.status === 'active' ? (
                          <Link href={`/mulklar/${r.id}`} className="line-clamp-2 font-medium hover:underline">
                            {r.title}
                          </Link>
                        ) : (
                          <span className="line-clamp-2 font-medium">{r.title}</span>
                        )}
                        <p className="text-xs text-muted">
                          {r.region}, {r.district}
                        </p>
                        {r.featured && r.featuredUntil ? (
                          <p className="text-xs font-medium text-accent-700 dark:text-accent-100">
                            {fmt(c.listings.premiumUntil, { date: formatDate(r.featuredUntil, locale) })}
                          </p>
                        ) : null}
                        {r.status === 'rejected' && r.moderationNote ? (
                          <p className="mt-1 text-xs text-danger">
                            {c.listings.moderationNote}: {r.moderationNote}
                          </p>
                        ) : null}
                      </div>
                    </div>
                  </Td>
                  <Td className="hidden md:table-cell">
                    {t.common.propertyTypes[r.type]}
                    <span className="block text-xs text-muted">{t.common.dealTypes[r.dealType]}</span>
                  </Td>
                  <Td className="whitespace-nowrap tabular-nums">
                    {formatMoney(r.price, locale)}
                    {r.dealType === 'rent' ? t.common.units.perMonth : ''}
                  </Td>
                  <Td>
                    <ListingStatusBadge status={r.status} label={t.common.status[r.status]} />
                  </Td>
                  <Td className="hidden tabular-nums lg:table-cell">{formatNumber(r.viewsCount)}</Td>
                  <Td className="hidden whitespace-nowrap lg:table-cell">{formatDate(r.updatedAt, locale)}</Td>
                  <Td className="text-right">
                    <ListingActions id={r.id} status={r.status} canWrite={canWrite} />
                  </Td>
                </tr>
              ))}
            </tbody>
          </Table>
        </Card>
      )}
    </>
  )
}
