import { parseCatalogFilters, type CatalogFilters } from '@/lib/catalog/filters'
import type { SearchPreference } from '@/lib/match/score'

/** Saved-search JSON (validated on save, but re-parsed defensively: old rows may predate schema changes). */
export function savedFilters(raw: Record<string, unknown>): CatalogFilters {
  return parseCatalogFilters(raw)
}

export function searchPreferenceFromFilters(raw: Record<string, unknown>): SearchPreference {
  const f = savedFilters(raw)
  return {
    type: f.type,
    dealType: f.dealType,
    region: f.region,
    district: f.district,
    priceMin: f.priceMin,
    priceMax: f.priceMax,
    rooms: f.rooms,
    areaMin: f.areaMin,
    areaMax: f.areaMax,
  }
}

/** Filters that define *what* is searched for; sort/page/view only change presentation. */
export function searchCriteria(f: CatalogFilters): CatalogFilters {
  const criteria = { ...f }
  delete criteria.sort
  delete criteria.page
  delete criteria.view
  return criteria
}
