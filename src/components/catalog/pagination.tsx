import { ChevronLeft, ChevronRight } from 'lucide-react'
import Link from 'next/link'
import { cn } from '@/lib/cn'
import { catalogHref, type CatalogFilters } from '@/lib/catalog/filters'
import { fmt } from '@/lib/format'
import type { Dictionary } from '@/lib/i18n/dictionaries'

/** Page numbers around the current page: 1 … 4 5 [6] 7 8 … 20 */
function pageWindow(page: number, count: number): (number | null)[] {
  const pages = new Set([1, count, page - 2, page - 1, page, page + 1, page + 2].filter((p) => p >= 1 && p <= count))
  const sorted = [...pages].sort((a, b) => a - b)
  const out: (number | null)[] = []
  sorted.forEach((p, i) => {
    const prev = sorted[i - 1]
    if (prev !== undefined && p - prev > 1) out.push(null)
    out.push(p)
  })
  return out
}

export function Pagination({ filters, page, pageCount, t }: { filters: CatalogFilters; page: number; pageCount: number; t: Dictionary }) {
  if (pageCount <= 1) return null
  const item = 'inline-flex h-10 min-w-10 items-center justify-center rounded-lg border border-border px-3 text-sm'
  return (
    <nav aria-label={t.catalog.pagination.label} className="mt-8 flex flex-wrap items-center justify-center gap-1.5">
      {page > 1 ? (
        <Link href={catalogHref(filters, { page: page - 1 })} className={cn(item, 'hover:bg-surface-2')} rel="prev">
          <ChevronLeft className="size-4" aria-hidden />
          <span className="sr-only sm:not-sr-only">{t.catalog.pagination.prev}</span>
        </Link>
      ) : null}
      {pageWindow(page, pageCount).map((p, i) =>
        p === null ? (
          <span key={`gap-${i}`} className="px-1 text-muted" aria-hidden>
            …
          </span>
        ) : (
          <Link
            key={p}
            href={catalogHref(filters, { page: p })}
            aria-current={p === page ? 'page' : undefined}
            aria-label={fmt(t.catalog.pagination.page, { n: p })}
            className={cn(item, p === page ? 'border-brand-600 bg-brand-600 text-white' : 'hover:bg-surface-2')}
          >
            {p}
          </Link>
        ),
      )}
      {page < pageCount ? (
        <Link href={catalogHref(filters, { page: page + 1 })} className={cn(item, 'hover:bg-surface-2')} rel="next">
          <span className="sr-only sm:not-sr-only">{t.catalog.pagination.next}</span>
          <ChevronRight className="size-4" aria-hidden />
        </Link>
      ) : null}
    </nav>
  )
}
