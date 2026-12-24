'use client'

import { Box, Building2, MapPin, Rotate3d } from 'lucide-react'
import Image from 'next/image'
import Link from 'next/link'
import { Badge } from '@/components/ui/badge'
import { cn } from '@/lib/cn'
import type { CatalogItem } from '@/lib/catalog/types'
import { formatMoney, formatMoneyShort, formatNumber } from '@/lib/format'
import { useI18n } from '@/lib/i18n/client'
import { CompareButton } from './compare-button'
import { FavoriteButton } from './favorite-button'

/** Listing card for the catalog, home page, favorites and cabinets. Pure props, works in server and client trees. */
export function PropertyCard({ item, priority = false, className }: { item: CatalogItem; priority?: boolean; className?: string }) {
  const { t, locale } = useI18n()
  const perMonth = item.dealType === 'rent' ? t.common.units.perMonth : ''
  const discounted = item.price < item.originalPrice
  return (
    <article className={cn('group relative flex flex-col overflow-hidden rounded-card border border-border bg-surface shadow-sm transition-shadow hover:shadow-md', className)}>
      <div className="relative aspect-[4/3] bg-surface-2">
        {item.coverUrl ? (
          <Image
            src={item.coverUrl}
            alt={item.title}
            fill
            priority={priority}
            sizes="(min-width: 1280px) 25vw, (min-width: 768px) 33vw, (min-width: 640px) 50vw, 100vw"
            className="object-cover"
          />
        ) : (
          <div className="flex h-full items-center justify-center text-muted">
            <Building2 className="size-12" aria-hidden />
            <span className="sr-only">{t.catalog.card.noPhoto}</span>
          </div>
        )}
        <ul className="absolute left-2 top-2 flex max-w-[75%] flex-wrap gap-1" aria-label={t.catalog.card.features}>
          {item.featured ? <li><Badge tone="warning">{t.catalog.badges.featured}</Badge></li> : null}
          {item.has3d ? (
            <li>
              <Badge tone="brand">
                <Box className="size-3" aria-hidden />
                {t.catalog.badges.model3d}
              </Badge>
            </li>
          ) : null}
          {item.has360 ? (
            <li>
              <Badge tone="brand">
                <Rotate3d className="size-3" aria-hidden />
                {t.catalog.badges.tour360}
              </Badge>
            </li>
          ) : null}
          {item.r2oEnabled ? <li><Badge tone="success">{t.catalog.badges.r2o}</Badge></li> : null}
          {item.mortgageAvailable ? <li><Badge tone="success">{t.catalog.badges.mortgage}</Badge></li> : null}
          {item.inAuction ? <li><Badge tone="danger">{t.catalog.badges.auction}</Badge></li> : null}
        </ul>
        <div className="absolute right-2 top-2 flex flex-col items-end gap-1">
          <FavoriteButton propertyId={item.id} initial={item.isFavorite} />
        </div>
      </div>
      <div className="flex flex-1 flex-col gap-2 p-4">
        <div>
          <p className="text-lg font-bold tabular-nums" title={formatMoney(item.price, locale)}>
            {formatMoneyShort(item.price, locale)}
            {perMonth}
          </p>
          {discounted ? (
            <p className="flex items-center gap-2 text-sm">
              <span className="text-muted line-through">
                <span className="sr-only">{t.catalog.card.oldPrice}: </span>
                {formatMoneyShort(item.originalPrice, locale)}
              </span>
              <Badge tone="danger">−{item.discountPercent}%</Badge>
            </p>
          ) : null}
          {item.pricePerM2 !== null && item.dealType === 'sale' ? (
            <p className="text-xs text-muted tabular-nums">
              {formatMoneyShort(item.pricePerM2, locale)}/{t.common.units.m2}
            </p>
          ) : null}
        </div>
        <h3 className="line-clamp-2 font-medium leading-snug">
          <Link href={`/mulklar/${item.id}`} className="after:absolute after:inset-0 after:content-['']">
            {item.title}
          </Link>
        </h3>
        <p className="text-sm text-muted">
          {[
            t.common.propertyTypes[item.type],
            item.rooms > 0 ? `${item.rooms} ${t.common.units.rooms}` : null,
            `${formatNumber(item.areaM2)} ${t.common.units.m2}`,
            item.floor !== null ? `${item.floor}${item.totalFloors ? `/${item.totalFloors}` : ''} ${t.common.units.floor}` : null,
          ]
            .filter(Boolean)
            .join(' · ')}
        </p>
        <p className="mt-auto flex items-center gap-1 text-sm text-muted">
          <MapPin className="size-4 shrink-0" aria-hidden />
          <span className="truncate">
            {item.district}, {item.region}
          </span>
        </p>
        <div className="flex items-center gap-2 pt-1">
          <CompareButton propertyId={item.id} />
        </div>
      </div>
    </article>
  )
}
