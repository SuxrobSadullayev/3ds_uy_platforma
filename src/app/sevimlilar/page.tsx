import type { Metadata } from 'next'
import { CompareTray } from '@/components/catalog/compare-tray'
import { PropertyCard } from '@/components/catalog/property-card'
import { ButtonLink } from '@/components/ui/button'
import { EmptyState, PageHeader } from '@/components/ui/card'
import { requirePageUser } from '@/lib/auth/rbac'
import { fmt } from '@/lib/format'
import { getT } from '@/lib/i18n/server'
import { listFavoriteItems } from '@/server/properties/queries'

export async function generateMetadata(): Promise<Metadata> {
  const t = await getT()
  return { title: t.catalog.favorites.title, robots: { index: false } }
}

export default async function FavoritesPage() {
  const user = await requirePageUser()
  const [t, { items, hiddenCount }] = await Promise.all([getT(), listFavoriteItems(user.id)])
  return (
    <div className="mx-auto max-w-7xl px-4 py-8">
      <PageHeader title={t.catalog.favorites.title} description={t.catalog.favorites.subtitle} />
      {hiddenCount > 0 ? <p className="mb-4 text-sm text-muted">{fmt(t.catalog.favorites.hidden, { n: hiddenCount })}</p> : null}
      {items.length > 0 ? (
        <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {items.map((item) => (
            <li key={item.id} className="flex">
              <PropertyCard item={item} className="w-full" />
            </li>
          ))}
        </ul>
      ) : (
        <EmptyState title={t.catalog.favorites.empty} text={t.catalog.favorites.emptyText} action={<ButtonLink href="/mulklar">{t.catalog.favorites.browse}</ButtonLink>} />
      )}
      <CompareTray />
    </div>
  )
}
