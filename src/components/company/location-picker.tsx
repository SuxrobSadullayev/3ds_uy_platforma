'use client'

import dynamic from 'next/dynamic'
import { useI18n } from '@/lib/i18n/client'

const LocationMap = dynamic(() => import('./location-map'), {
  ssr: false,
  loading: () => <MapPlaceholder />,
})

function MapPlaceholder() {
  const { t } = useI18n()
  return (
    <div className="flex h-72 w-full items-center justify-center rounded-lg bg-surface-2 text-sm text-muted" role="status">
      {t.company.wizard.f.mapLoading}
    </div>
  )
}

/** Click-to-pick map. Coordinates can also be typed into the numeric fields next to it (keyboard users). */
export function LocationPicker({ lat, lng, onPick }: { lat: string; lng: string; onPick: (lat: number, lng: number) => void }) {
  const { t } = useI18n()
  const la = Number(lat)
  const ln = Number(lng)
  const pin: [number, number] | null = lat !== '' && lng !== '' && Number.isFinite(la) && Number.isFinite(ln) && Math.abs(la) <= 90 && Math.abs(ln) <= 180 ? [la, ln] : null
  return <LocationMap pin={pin} onPick={onPick} label={t.company.wizard.f.mapLabel} />
}
