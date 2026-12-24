'use client'

import dynamic from 'next/dynamic'
import type { MapPoint } from '@/lib/catalog/types'
import { useI18n } from '@/lib/i18n/client'

function MapLoading() {
  const { t } = useI18n()
  return (
    <div className="flex h-[70vh] min-h-[420px] items-center justify-center rounded-card border border-border bg-surface-2 text-sm text-muted" role="status">
      {t.catalog.map.loading}
    </div>
  )
}

const CatalogMap = dynamic(() => import('./catalog-map'), { ssr: false, loading: MapLoading })

export function MapView({ points }: { points: MapPoint[] }) {
  return <CatalogMap points={points} className="z-0 h-[70vh] min-h-[420px] w-full overflow-hidden rounded-card border border-border" />
}
