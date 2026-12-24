'use client'

import 'leaflet/dist/leaflet.css'
import Link from 'next/link'
import { CircleMarker, MapContainer, Popup, TileLayer } from 'react-leaflet'
import type { MapPoint } from '@/lib/catalog/types'
import { formatMoneyShort, formatNumber } from '@/lib/format'
import { useI18n } from '@/lib/i18n/client'

const TASHKENT: [number, number] = [41.3111, 69.2797]

/** OpenStreetMap view of catalog results. Loaded client-only (Leaflet touches window). */
export default function CatalogMap({ points, className }: { points: MapPoint[]; className?: string }) {
  const { t, locale } = useI18n()
  const bounds = points.length > 1 ? (points.map((p) => [p.lat, p.lng]) as [number, number][]) : undefined
  const center: [number, number] = points.length === 1 && points[0] ? [points[0].lat, points[0].lng] : TASHKENT
  return (
    <MapContainer
      bounds={bounds}
      boundsOptions={{ padding: [32, 32], maxZoom: 15 }}
      center={bounds ? undefined : center}
      zoom={bounds ? undefined : points.length === 1 ? 15 : 11}
      scrollWheelZoom
      className={className}
      style={{ minHeight: 420 }}
    >
      <TileLayer
        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
        url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
      />
      {points.map((p) => (
        <CircleMarker
          key={p.id}
          center={[p.lat, p.lng]}
          radius={9}
          pathOptions={{ color: '#1d4ed8', weight: 2, fillColor: p.dealType === 'rent' ? '#059669' : '#2563eb', fillOpacity: 0.85 }}
        >
          <Popup>
            <div className="min-w-44 text-slate-900">
              <p className="font-semibold">
                {formatMoneyShort(p.price, locale)}
                {p.dealType === 'rent' ? t.common.units.perMonth : ''}
              </p>
              <p className="text-xs">
                {p.rooms > 0 ? `${p.rooms} ${t.common.units.rooms} · ` : ''}
                {formatNumber(p.areaM2)} {t.common.units.m2}
              </p>
              <Link href={`/mulklar/${p.id}`} className="mt-1 block text-sm font-medium text-blue-700 underline">
                {p.title}
              </Link>
            </div>
          </Popup>
        </CircleMarker>
      ))}
    </MapContainer>
  )
}
