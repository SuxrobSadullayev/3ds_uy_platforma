'use client'

import 'leaflet/dist/leaflet.css'
import { useEffect } from 'react'
import { CircleMarker, MapContainer, TileLayer, useMap, useMapEvents } from 'react-leaflet'

const TASHKENT: [number, number] = [41.3111, 69.2797]

function ClickToPick({ onPick }: { onPick: (lat: number, lng: number) => void }) {
  useMapEvents({ click: (e) => onPick(Number(e.latlng.lat.toFixed(6)), Number(e.latlng.lng.toFixed(6))) })
  return null
}

function FollowPin({ pin }: { pin: [number, number] | null }) {
  const map = useMap()
  const lat = pin?.[0]
  const lng = pin?.[1]
  useEffect(() => {
    if (lat !== undefined && lng !== undefined) map.panTo([lat, lng])
  }, [map, lat, lng])
  return null
}

/** Leaflet map (client-only, loaded via next/dynamic). A click sets the pin. */
export default function LocationMap({ pin, onPick, label }: { pin: [number, number] | null; onPick: (lat: number, lng: number) => void; label: string }) {
  return (
    <MapContainer center={pin ?? TASHKENT} zoom={pin ? 15 : 11} scrollWheelZoom={false} className="h-72 w-full rounded-lg" aria-label={label}>
      <TileLayer attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>' url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" />
      <ClickToPick onPick={onPick} />
      <FollowPin pin={pin} />
      {pin ? <CircleMarker center={pin} radius={9} pathOptions={{ color: '#1d4ed8', fillColor: '#2563eb', fillOpacity: 0.8 }} /> : null}
    </MapContainer>
  )
}
