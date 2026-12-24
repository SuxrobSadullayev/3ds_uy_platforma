'use client'

import { GitCompareArrows, X } from 'lucide-react'
import { useRouter } from 'next/navigation'
import { useState } from 'react'
import { cn } from '@/lib/cn'
import { fmt } from '@/lib/format'
import { useI18n } from '@/lib/i18n/client'
import { COMPARE_MAX } from '@/lib/catalog/pricing'
import { useCompare } from './compare-store'

export function CompareButton({ propertyId, className, withLabel = false }: { propertyId: string; className?: string; withLabel?: boolean }) {
  const { t } = useI18n()
  const { ids, toggle, full } = useCompare()
  const [message, setMessage] = useState('')
  const active = ids.includes(propertyId)
  const label = active ? t.catalog.compare.remove : t.catalog.compare.add
  return (
    <>
      <button
        type="button"
        aria-pressed={active}
        aria-label={withLabel ? undefined : label}
        title={label}
        onClick={() => setMessage(toggle(propertyId) ? '' : fmt(t.catalog.compare.full, { n: COMPARE_MAX }))}
        className={cn(
          'relative z-10 inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors',
          active ? 'border-brand-500 bg-brand-50 text-brand-700 dark:bg-brand-900 dark:text-brand-100' : 'border-border bg-surface text-muted hover:text-fg',
          !active && full && 'opacity-60',
          className,
        )}
      >
        <GitCompareArrows className="size-4" aria-hidden />
        {withLabel ? label : <span className="sr-only sm:not-sr-only">{t.catalog.compare.short}</span>}
      </button>
      <span role="status" aria-live="polite" className={message ? 'relative z-10 text-xs text-danger' : 'sr-only'}>
        {message}
      </span>
    </>
  )
}

/** On the compare page: drops a listing from the stored list and from the URL. */
export function CompareRemoveButton({ propertyId, ids }: { propertyId: string; ids: string[] }) {
  const { t } = useI18n()
  const { ids: stored, toggle } = useCompare()
  const router = useRouter()
  return (
    <button
      type="button"
      onClick={() => {
        if (stored.includes(propertyId)) toggle(propertyId)
        const rest = ids.filter((id) => id !== propertyId)
        router.replace(rest.length ? `/solishtirish?ids=${rest.join(',')}` : '/solishtirish')
      }}
      className="inline-flex items-center gap-1.5 rounded-lg border border-border px-2.5 py-1.5 text-xs font-medium text-muted hover:text-fg"
    >
      <X className="size-4" aria-hidden />
      {t.catalog.compare.remove}
    </button>
  )
}
