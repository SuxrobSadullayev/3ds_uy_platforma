import { Sparkles } from 'lucide-react'
import { PropertyCard } from '@/components/catalog/property-card'
import type { CatalogItem } from '@/lib/catalog/types'
import { fmt } from '@/lib/format'
import type { Dictionary } from '@/lib/i18n/dictionaries'
import type { Recommendation, RecommendationReason } from '@/server/buyer/queries'

export function reasonText(r: RecommendationReason, t: Dictionary): string {
  const m = t.buyer.match.reasons
  switch (r.code) {
    case 'district':
      return fmt(m.district, { district: r.district })
    case 'region':
      return fmt(m.region, { region: r.region })
    case 'type':
      return fmt(m.type, { type: t.common.propertyTypes[r.type as keyof typeof t.common.propertyTypes] ?? r.type })
    case 'budget':
      return m.budget
    case 'rooms':
      return fmt(m.rooms, { n: r.rooms })
    case 'area':
      return m.area
    case 'featured':
      return m.featured
    case 'popular':
      return fmt(m.popular, { district: r.district })
    case 'new':
      return m.new
  }
}

/** Catalog cards with the AI Match score and the reasons each listing was picked. */
export function RecommendationGrid({ recs, items, t }: { recs: Recommendation[]; items: CatalogItem[]; t: Dictionary }) {
  const byId = new Map(items.map((i) => [i.id, i]))
  return (
    <ul className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
      {recs.map((rec, i) => {
        const item = byId.get(rec.id)
        if (!item) return null
        return (
          <li key={rec.id} className="flex flex-col gap-2">
            <PropertyCard item={item} priority={i < 2} />
            <div className="rounded-lg border border-border bg-surface-2 px-3 py-2 text-sm">
              <p className="flex items-center justify-between gap-2 font-medium">
                <span className="flex items-center gap-1.5">
                  <Sparkles className="size-4 text-accent-600" aria-hidden />
                  {t.buyer.match.why}
                </span>
                {rec.score !== null ? <span className="tabular-nums text-brand-700 dark:text-brand-200">{fmt(t.buyer.match.score, { n: rec.score })}</span> : null}
              </p>
              {rec.reasons.length > 0 ? (
                <ul className="mt-1 list-inside list-disc text-muted">
                  {rec.reasons.map((r) => (
                    <li key={JSON.stringify(r)}>{reasonText(r, t)}</li>
                  ))}
                </ul>
              ) : null}
            </div>
          </li>
        )
      })}
    </ul>
  )
}
