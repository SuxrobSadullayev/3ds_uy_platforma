'use client'

import { ChevronLeft, ChevronRight } from 'lucide-react'
import Image from 'next/image'
import { useState, type KeyboardEvent } from 'react'
import { cn } from '@/lib/cn'
import { fmt } from '@/lib/format'
import { useI18n } from '@/lib/i18n/client'

/** Photo gallery: arrow buttons, thumbnails, ←/→/Home/End keys when focused. */
export function Gallery({ images, title }: { images: { id: string; url: string }[]; title: string }) {
  const { t } = useI18n()
  const [index, setIndex] = useState(0)
  const count = images.length
  const current = images[index]
  if (!current) return null
  const go = (i: number) => setIndex(((i % count) + count) % count)
  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    const next = { ArrowLeft: index - 1, ArrowRight: index + 1, Home: 0, End: count - 1 }[e.key]
    if (next === undefined) return
    e.preventDefault()
    go(next)
  }
  const label = fmt(t.property.gallery.position, { n: index + 1, total: count })
  return (
    <div role="region" aria-roledescription={t.property.gallery.carousel} aria-label={t.property.gallery.title}>
      <div
        tabIndex={0}
        onKeyDown={onKeyDown}
        className="relative aspect-[16/10] overflow-hidden rounded-card border border-border bg-surface-2"
        aria-label={`${title}. ${label}`}
      >
        <Image src={current.url} alt={`${title} — ${label}`} fill priority sizes="(min-width: 1024px) 66vw, 100vw" className="object-cover" />
        {count > 1 ? (
          <>
            <button
              type="button"
              onClick={() => go(index - 1)}
              aria-label={t.property.gallery.prev}
              className="absolute left-3 top-1/2 flex size-10 -translate-y-1/2 items-center justify-center rounded-full bg-surface/90 text-fg shadow hover:bg-surface"
            >
              <ChevronLeft className="size-5" aria-hidden />
            </button>
            <button
              type="button"
              onClick={() => go(index + 1)}
              aria-label={t.property.gallery.next}
              className="absolute right-3 top-1/2 flex size-10 -translate-y-1/2 items-center justify-center rounded-full bg-surface/90 text-fg shadow hover:bg-surface"
            >
              <ChevronRight className="size-5" aria-hidden />
            </button>
            <span aria-live="polite" className="absolute bottom-3 right-3 rounded-full bg-black/60 px-2.5 py-0.5 text-xs text-white">
              {index + 1} / {count}
            </span>
          </>
        ) : null}
      </div>
      {count > 1 ? (
        <ul className="mt-2 flex gap-2 overflow-x-auto pb-1" aria-label={t.property.gallery.thumbnails}>
          {images.map((img, i) => (
            <li key={img.id} className="shrink-0">
              <button
                type="button"
                onClick={() => go(i)}
                aria-current={i === index ? 'true' : undefined}
                aria-label={fmt(t.property.gallery.position, { n: i + 1, total: count })}
                className={cn('relative block h-16 w-24 overflow-hidden rounded-lg border-2', i === index ? 'border-brand-600' : 'border-transparent opacity-80 hover:opacity-100')}
              >
                <Image src={img.url} alt="" fill sizes="96px" className="object-cover" />
              </button>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  )
}
