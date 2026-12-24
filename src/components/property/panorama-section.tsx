'use client'

import { useState } from 'react'
import { cn } from '@/lib/cn'
import { fmt } from '@/lib/format'
import { useI18n } from '@/lib/i18n/client'
import { PanoramaViewer } from '@/components/viewer3d/lazy'

/** One 360° viewer (one WebGL context) with a switcher when the listing has several panoramas. */
export function PanoramaSection({ items, title }: { items: { id: string; url: string; mimeType: string }[]; title: string }) {
  const { t } = useI18n()
  const [active, setActive] = useState(0)
  const current = items[active]
  if (!current) return null
  return (
    <div className="flex flex-col gap-2">
      {items.length > 1 ? (
        <div role="group" aria-label={t.property.viewer.panoramaList} className="flex flex-wrap gap-2">
          {items.map((p, i) => (
            <button
              key={p.id}
              type="button"
              aria-pressed={i === active}
              onClick={() => setActive(i)}
              className={cn('rounded-lg border px-3 py-1.5 text-sm', i === active ? 'border-brand-600 bg-brand-600 text-white' : 'border-border bg-surface hover:bg-surface-2')}
            >
              {fmt(t.property.viewer.panoramaN, { n: i + 1 })}
            </button>
          ))}
        </div>
      ) : null}
      <PanoramaViewer key={current.id} src={current.url} mimeType={current.mimeType} title={title} />
    </div>
  )
}
