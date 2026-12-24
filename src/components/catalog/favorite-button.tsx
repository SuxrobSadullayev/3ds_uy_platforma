'use client'

import { Heart } from 'lucide-react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useState, useTransition } from 'react'
import { cn } from '@/lib/cn'
import { useI18n } from '@/lib/i18n/client'
import { toggleFavorite } from '@/server/favorites/actions'

/** Heart toggle. `initial === null` means a signed-out visitor: the button links to the login page. */
export function FavoriteButton({ propertyId, initial, className, withLabel = false }: { propertyId: string; initial: boolean | null; className?: string; withLabel?: boolean }) {
  const { t } = useI18n()
  const pathname = usePathname()
  const [fav, setFav] = useState(Boolean(initial))
  const [error, setError] = useState('')
  const [pending, start] = useTransition()
  const base = cn(
    'relative z-10 inline-flex items-center justify-center gap-1.5 rounded-full bg-surface/90 p-2 text-sm font-medium shadow-sm backdrop-blur transition-colors hover:bg-surface',
    withLabel && 'rounded-lg border border-border px-3',
    className,
  )
  if (initial === null) {
    return (
      <Link href={`/kirish?next=${encodeURIComponent(pathname)}`} className={base} aria-label={withLabel ? undefined : t.catalog.favorite.loginToSave} title={t.catalog.favorite.loginToSave}>
        <Heart className="size-5 text-muted" aria-hidden />
        {withLabel ? t.catalog.favorite.add : null}
      </Link>
    )
  }
  const label = fav ? t.catalog.favorite.remove : t.catalog.favorite.add
  return (
    <>
      <button
        type="button"
        className={base}
        aria-pressed={fav}
        aria-label={withLabel ? undefined : label}
        title={label}
        disabled={pending}
        onClick={() => {
          const next = !fav
          setFav(next)
          setError('')
          start(async () => {
            const res = await toggleFavorite(propertyId)
            if (res.ok) setFav(res.data.favorite)
            else {
              setFav(!next)
              setError(res.error)
            }
          })
        }}
      >
        <Heart className={cn('size-5', fav ? 'fill-red-500 text-red-500' : 'text-muted')} aria-hidden />
        {withLabel ? label : null}
      </button>
      <span role="status" aria-live="polite" className={error ? 'relative z-10 text-xs text-danger' : 'sr-only'}>
        {error}
      </span>
    </>
  )
}
