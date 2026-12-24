import type { CatalogFilters } from '@/lib/catalog/filters'
import { fmt, formatMoneyShort, formatNumber, type Locale } from '@/lib/format'
import type { Dictionary } from '@/lib/i18n/dictionaries'

/** Human-readable chips for a saved search's criteria. */
export function searchSummary(f: CatalogFilters, t: Dictionary, locale: Locale): string[] {
  const c = t.buyer.searches.criteria
  const chips: string[] = []
  if (f.dealType) chips.push(t.common.dealTypes[f.dealType])
  if (f.type) chips.push(t.common.propertyTypes[f.type])
  if (f.region) chips.push(f.region)
  if (f.district) chips.push(f.district)
  if (f.q) chips.push(fmt(c.q, { v: f.q }))
  if (f.priceMin !== undefined) chips.push(fmt(c.priceMin, { v: formatMoneyShort(f.priceMin, locale) }))
  if (f.priceMax !== undefined) chips.push(fmt(c.priceMax, { v: formatMoneyShort(f.priceMax, locale) }))
  if (f.areaMin !== undefined) chips.push(fmt(c.areaMin, { v: formatNumber(f.areaMin) }))
  if (f.areaMax !== undefined) chips.push(fmt(c.areaMax, { v: formatNumber(f.areaMax) }))
  if (f.rooms !== undefined) chips.push(fmt(c.rooms, { v: f.rooms >= 4 ? `${f.rooms}+` : f.rooms }))
  if (f.floorMin !== undefined) chips.push(fmt(c.floorMin, { v: f.floorMin }))
  if (f.floorMax !== undefined) chips.push(fmt(c.floorMax, { v: f.floorMax }))
  if (f.yearMin !== undefined) chips.push(fmt(c.yearMin, { v: f.yearMin }))
  if (f.mortgage) chips.push(c.mortgage)
  if (f.installment) chips.push(c.installment)
  if (f.r2o) chips.push(c.r2o)
  if (f.has3d) chips.push(c.has3d)
  return chips
}
