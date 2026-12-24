import { describe, expect, it } from 'vitest'
import { searchCriteria, searchPreferenceFromFilters } from '@/server/buyer/filters'
import { CHAT_ATTACHMENT_MIME, safeFileName } from '@/server/chat/rules'
import { parseCatalogFilters } from '@/lib/catalog/filters'

describe('saved search filters', () => {
  it('drops presentation-only keys', () => {
    const f = parseCatalogFilters(new URLSearchParams('type=apartment&sort=price_asc&page=3&view=map&rooms=2'))
    expect(searchCriteria(f)).toEqual({ type: 'apartment', rooms: 2 })
  })
  it('maps stored JSON to a match preference and ignores junk', () => {
    const pref = searchPreferenceFromFilters({ type: 'house', region: 'Samarqand', priceMax: '500000000', rooms: 'x', evil: '<script>' })
    expect(pref).toMatchObject({ type: 'house', region: 'Samarqand', priceMax: 500_000_000, rooms: undefined })
    expect(pref).not.toHaveProperty('evil')
  })
})

describe('chat attachments', () => {
  it('allows only images and PDF', () => {
    expect(CHAT_ATTACHMENT_MIME).toContain('application/pdf')
    expect(CHAT_ATTACHMENT_MIME).not.toContain('image/svg+xml')
  })
  it('sanitizes display names and forces the verified extension', () => {
    expect(safeFileName('../../etc/passwd', 'application/pdf')).toBe('passwd.pdf')
    expect(safeFileName('C:\\Users\\a\\photo <1>.png.exe', 'image/png')).toBe('photo 1.png.png')
    expect(safeFileName('', 'image/jpeg')).toBe('fayl.jpg')
    expect(safeFileName('a'.repeat(300) + '.pdf', 'application/pdf')).toHaveLength(104)
  })
})
