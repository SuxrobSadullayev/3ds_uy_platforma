import type { PropertyType } from '@/lib/db/schema'

/** Serializable listing summary used by catalog cards, map, favorites, compare and similar lists. */
export type CatalogItem = {
  id: string
  title: string
  type: PropertyType
  dealType: 'sale' | 'rent'
  /** price after an active discount (monthly rent when dealType = rent) */
  price: number
  /** list price; greater than `price` only while a discount is active */
  originalPrice: number
  discountPercent: number | null
  discountUntil: string | null
  pricePerM2: number | null
  areaM2: number
  rooms: number
  floor: number | null
  totalFloors: number | null
  yearBuilt: number | null
  region: string
  district: string
  address: string
  lat: number | null
  lng: number | null
  coverUrl: string | null
  has3d: boolean
  has360: boolean
  r2oEnabled: boolean
  mortgageAvailable: boolean
  installmentMonths: number | null
  featured: boolean
  inAuction: boolean
  /** null for signed-out visitors */
  isFavorite: boolean | null
}

export type MapPoint = {
  id: string
  title: string
  price: number
  dealType: 'sale' | 'rent'
  lat: number
  lng: number
  rooms: number
  areaM2: number
}
