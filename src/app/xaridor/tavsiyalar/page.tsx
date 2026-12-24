import { RecommendationGrid } from '@/components/buyer/recommendation-grid'
import { ButtonLink } from '@/components/ui/button'
import { EmptyState, PageHeader } from '@/components/ui/card'
import { requirePageUser } from '@/lib/auth/rbac'
import { getT } from '@/lib/i18n/server'
import { getRecommendations } from '@/server/buyer/queries'
import { getCatalogItems } from '@/server/properties/queries'

export const metadata = { title: 'AI Match tavsiyalari' }

export default async function RecommendationsPage() {
  const user = await requirePageUser('buyer')
  const t = await getT()
  const recs = await getRecommendations(user.id, 24)
  const items = await getCatalogItems(recs.items.map((r) => r.id), user.id)
  return (
    <>
      <PageHeader title={t.buyer.match.title} description={t.buyer.match.subtitle} />
      {recs.coldStart && items.length > 0 ? (
        <p role="note" className="mb-6 rounded-lg border border-border bg-surface-2 px-4 py-3 text-sm text-muted">
          {t.buyer.match.coldStart}
        </p>
      ) : null}
      {items.length > 0 ? (
        <RecommendationGrid recs={recs.items} items={items} t={t} />
      ) : (
        <EmptyState
          title={t.buyer.match.empty}
          text={t.buyer.match.emptyText}
          action={<ButtonLink href="/mulklar">{t.buyer.dashboard.browseCatalog}</ButtonLink>}
        />
      )}
    </>
  )
}
