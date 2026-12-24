'use client'

import { GitCompareArrows, X } from 'lucide-react'
import Link from 'next/link'
import { fmt } from '@/lib/format'
import { useI18n } from '@/lib/i18n/client'
import { COMPARE_MAX } from '@/lib/catalog/pricing'
import { useCompare } from './compare-store'

/** Floating bar shown while at least one listing is selected for comparison. */
export function CompareTray() {
  const { t } = useI18n()
  const { ids, clear } = useCompare()
  return (
    <div aria-live="polite">
      {ids.length > 0 ? (
        <div role="region" aria-label={t.catalog.compare.title} className="fixed inset-x-0 bottom-4 z-30 flex justify-center px-4">
          <div className="flex items-center gap-2 rounded-full border border-border bg-surface px-3 py-2 shadow-lg">
            <GitCompareArrows className="size-5 text-brand-600 dark:text-brand-200" aria-hidden />
            <span className="text-sm font-medium">{fmt(t.catalog.compare.selected, { n: ids.length, max: COMPARE_MAX })}</span>
            <Link
              href={`/solishtirish?ids=${ids.join(',')}`}
              className="rounded-full bg-brand-600 px-3 py-1.5 text-sm font-medium text-white hover:bg-brand-700"
            >
              {t.catalog.compare.open}
            </Link>
            <button type="button" onClick={clear} className="rounded-full p-1.5 text-muted hover:bg-surface-2 hover:text-fg" aria-label={t.catalog.compare.clear}>
              <X className="size-4" aria-hidden />
            </button>
          </div>
        </div>
      ) : null}
    </div>
  )
}
