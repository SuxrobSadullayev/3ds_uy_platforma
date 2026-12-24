import { z } from 'zod'
import { dealType, propertyType } from '@/lib/db/schema'
import { REGIONS } from '@/lib/validation/common'

export const CATALOG_PAGE_SIZE = 24
export const CATALOG_SORTS = ['newest', 'price_asc', 'price_desc', 'area_desc', 'ppm_asc'] as const
export type CatalogSort = (typeof CATALOG_SORTS)[number]
export const CATALOG_VIEWS = ['list', 'map'] as const
/** `rooms=4` means "4 or more". */
export const ROOM_OPTIONS = [1, 2, 3, 4] as const

const MAX_MONEY = 1e13
const int = (min: number, max: number) => z.coerce.number().int().min(min).max(max).optional().catch(undefined)
const flag = z
  .union([z.boolean(), z.string()])
  .transform((v) => v === true || v === '1' || v === 'true' || v === 'on')
  .optional()
  .catch(undefined)

/**
 * Catalog filters as they appear in the URL (and in saved searches).
 * Invalid values are dropped instead of failing the whole request: a public GET form must never 400.
 */
export const catalogFiltersSchema = z.object({
  q: z.string().trim().max(100).optional().catch(undefined),
  dealType: z.enum(dealType.enumValues).optional().catch(undefined),
  type: z.enum(propertyType.enumValues).optional().catch(undefined),
  region: z.enum(REGIONS).optional().catch(undefined),
  district: z.string().trim().max(80).optional().catch(undefined),
  priceMin: int(0, MAX_MONEY),
  priceMax: int(0, MAX_MONEY),
  areaMin: int(0, 100_000),
  areaMax: int(0, 100_000),
  rooms: int(1, 4),
  floorMin: int(-5, 200),
  floorMax: int(-5, 200),
  yearMin: int(1900, 2100),
  mortgage: flag,
  installment: flag,
  r2o: flag,
  has3d: flag,
  sort: z.enum(CATALOG_SORTS).optional().catch(undefined),
  page: int(1, 10_000),
  view: z.enum(CATALOG_VIEWS).optional().catch(undefined),
})

export type CatalogFilters = z.infer<typeof catalogFiltersSchema>
export type SearchParamsInput = URLSearchParams | Record<string, string | string[] | undefined>

function swapIfReversed<K extends 'priceMin' | 'areaMin' | 'floorMin'>(
  f: CatalogFilters,
  min: K,
  max: 'priceMax' | 'areaMax' | 'floorMax',
): void {
  const lo = f[min]
  const hi = f[max]
  if (lo !== undefined && hi !== undefined && lo > hi) {
    f[min] = hi
    f[max] = lo
  }
}

const DEFAULTS: Partial<Record<keyof CatalogFilters, string>> = { sort: 'newest', page: '1', view: 'list' }

/** Parses page searchParams (or a saved-search object) into clean filters. Never throws. */
export function parseCatalogFilters(input: SearchParamsInput | Record<string, unknown>): CatalogFilters {
  const raw: Record<string, unknown> = {}
  for (const key of Object.keys(catalogFiltersSchema.shape)) {
    const v = input instanceof URLSearchParams ? input.get(key) : (input as Record<string, unknown>)[key]
    const value = Array.isArray(v) ? v[0] : v
    if (value === undefined || value === null || (typeof value === 'string' && value.trim() === '')) continue
    raw[key] = value
  }
  const f = catalogFiltersSchema.parse(raw)
  // drop empty values, false flags and defaults so the object stays minimal (and saved searches compare equal)
  for (const key of Object.keys(f) as (keyof CatalogFilters)[]) {
    const v = f[key]
    if (v === undefined || v === '' || v === false || DEFAULTS[key] === String(v)) delete f[key]
  }
  swapIfReversed(f, 'priceMin', 'priceMax')
  swapIfReversed(f, 'areaMin', 'areaMax')
  swapIfReversed(f, 'floorMin', 'floorMax')
  return f
}

/** Inverse of parseCatalogFilters: only non-default values, stable key order. */
export function filtersToSearchParams(filters: CatalogFilters, overrides: Partial<CatalogFilters> = {}): URLSearchParams {
  const merged: CatalogFilters = { ...filters, ...overrides }
  const sp = new URLSearchParams()
  for (const key of Object.keys(catalogFiltersSchema.shape) as (keyof CatalogFilters)[]) {
    const v = merged[key]
    if (v === undefined || v === false || v === '') continue
    const s = v === true ? '1' : String(v)
    if (DEFAULTS[key] === s) continue
    sp.set(key, s)
  }
  return sp
}

/** `/mulklar?...` link for the given filters. */
export function catalogHref(filters: CatalogFilters, overrides: Partial<CatalogFilters> = {}): string {
  const qs = filtersToSearchParams(filters, overrides).toString()
  return qs ? `/mulklar?${qs}` : '/mulklar'
}

/** Number of user-chosen filters (sort, page and view are not filters). */
export function activeFilterCount(filters: CatalogFilters): number {
  return Object.keys(filters).filter((k) => k !== 'sort' && k !== 'page' && k !== 'view').length
}

/** Escapes LIKE wildcards so user text is matched literally (used with ILIKE ... ESCAPE '\'). */
export function escapeLike(s: string): string {
  return s.replace(/[\\%_]/g, (c) => `\\${c}`)
}
