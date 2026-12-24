import { describe, expect, it } from 'vitest'
import { activeFilterCount, catalogHref, escapeLike, filtersToSearchParams, parseCatalogFilters } from '@/lib/catalog/filters'

describe('parseCatalogFilters', () => {
  it('parses valid params and coerces numbers/flags', () => {
    const f = parseCatalogFilters(
      new URLSearchParams('dealType=sale&type=apartment&region=Samarqand&priceMin=100&priceMax=900&rooms=4&mortgage=1&has3d=on&sort=price_asc&page=2&view=map&q=%20Chilonzor%20'),
    )
    expect(f).toEqual({
      dealType: 'sale',
      type: 'apartment',
      region: 'Samarqand',
      priceMin: 100,
      priceMax: 900,
      rooms: 4,
      mortgage: true,
      has3d: true,
      sort: 'price_asc',
      page: 2,
      view: 'map',
      q: 'Chilonzor',
    })
  })

  it('drops invalid and empty values instead of throwing', () => {
    const f = parseCatalogFilters({ type: 'castle', priceMin: 'abc', rooms: '9', page: '0', sort: 'x', areaMin: '', q: '   ', r2o: 'no' })
    expect(f).toEqual({})
  })

  it('swaps reversed ranges', () => {
    expect(parseCatalogFilters({ priceMin: '500', priceMax: '100', floorMin: '9', floorMax: '2' })).toMatchObject({
      priceMin: 100,
      priceMax: 500,
      floorMin: 2,
      floorMax: 9,
    })
  })

  it('takes the first value of repeated params', () => {
    expect(parseCatalogFilters({ rooms: ['2', '3'] })).toEqual({ rooms: 2 })
  })

  it('accepts saved-search objects with native types', () => {
    expect(parseCatalogFilters({ priceMax: 5, mortgage: true, region: 'Navoiy' })).toEqual({ priceMax: 5, mortgage: true, region: 'Navoiy' })
  })
})

describe('filtersToSearchParams', () => {
  it('round-trips and omits defaults', () => {
    const f = parseCatalogFilters(new URLSearchParams('type=house&rooms=2&r2o=1&sort=newest&page=1&view=list'))
    const sp = filtersToSearchParams(f)
    expect(sp.toString()).toBe('type=house&rooms=2&r2o=1')
    expect(parseCatalogFilters(sp)).toEqual(f)
  })

  it('applies overrides and resets page when asked', () => {
    const f = parseCatalogFilters({ page: '3', dealType: 'rent' })
    expect(catalogHref(f, { page: 4 })).toBe('/mulklar?dealType=rent&page=4')
    expect(catalogHref(f, { page: undefined, view: 'map' })).toBe('/mulklar?dealType=rent&view=map')
    expect(catalogHref({})).toBe('/mulklar')
  })

  it('counts only real filters', () => {
    expect(activeFilterCount({ sort: 'price_asc', page: 2, view: 'map', rooms: 1, has3d: true })).toBe(2)
  })
})

describe('escapeLike', () => {
  it('escapes wildcards and backslashes', () => {
    expect(escapeLike('50%_off\\')).toBe('50\\%\\_off\\\\')
  })
})
