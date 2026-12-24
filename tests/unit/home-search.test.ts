import { describe, expect, it } from 'vitest'
import { buildSearchQuery } from '@/components/home/search-query'
import { parseCatalogFilters } from '@/lib/catalog/filters'

const form = (entries: Record<string, string>) => {
  const fd = new FormData()
  for (const [k, v] of Object.entries(entries)) fd.set(k, v)
  return fd
}

describe('home search query', () => {
  it('drops empty fields and normalizes the price', () => {
    expect(buildSearchQuery(form({ dealType: 'sale', type: '', region: '', priceMax: '900 000 000', rooms: '' }))).toBe(
      '?dealType=sale&priceMax=900000000',
    )
  })

  it('returns an empty string when nothing is chosen', () => {
    expect(buildSearchQuery(form({ priceMax: 'abc', rooms: ' ' }))).toBe('')
    expect(buildSearchQuery(form({ priceMax: '000' }))).toBe('')
  })

  it('produces params the catalog parser understands', () => {
    const qs = buildSearchQuery(form({ dealType: 'rent', type: 'apartment', region: 'Toshkent shahri', priceMax: '8 000 000', rooms: '2' }))
    expect(parseCatalogFilters(new URLSearchParams(qs.slice(1)))).toEqual({
      dealType: 'rent',
      type: 'apartment',
      region: 'Toshkent shahri',
      priceMax: 8_000_000,
      rooms: 2,
    })
  })

  it('ignores unknown fields', () => {
    expect(buildSearchQuery(form({ evil: 'x', rooms: '3' }))).toBe('?rooms=3')
  })
})
