import { describe, expect, it } from 'vitest'
import { dateSpan, lastDays, parseLocalDate, periodRange, tashkentDateKey } from '@/lib/admin/period'

describe('parseLocalDate', () => {
  it('rejects malformed and impossible dates', () => {
    expect(parseLocalDate('2026-02-30')).toBeNull()
    expect(parseLocalDate('2026-2-3')).toBeNull()
    expect(parseLocalDate('x')).toBeNull()
    expect(parseLocalDate('2024-02-29')).toEqual({ y: 2024, m: 2, d: 29 })
  })
})

describe('periodRange (Asia/Tashkent, UTC+5)', () => {
  it('day', () => {
    expect(periodRange('day', '2026-12-24')).toEqual({
      start: new Date('2026-12-23T19:00:00.000Z'),
      end: new Date('2026-12-24T19:00:00.000Z'),
    })
  })
  it('ISO week starts Monday', () => {
    // 2026-12-24 is a Thursday → week Mon 21 .. Mon 28
    expect(periodRange('week', '2026-12-24')).toEqual({
      start: new Date('2026-12-20T19:00:00.000Z'),
      end: new Date('2026-12-27T19:00:00.000Z'),
    })
    // Sunday belongs to the week that started the previous Monday
    expect(periodRange('week', '2026-12-27')?.start).toEqual(new Date('2026-12-20T19:00:00.000Z'))
  })
  it('month rolls over the year', () => {
    expect(periodRange('month', '2026-12-05')).toEqual({
      start: new Date('2026-11-30T19:00:00.000Z'),
      end: new Date('2026-12-31T19:00:00.000Z'),
    })
  })
  it('year', () => {
    expect(periodRange('year', '2026-06-15')).toEqual({
      start: new Date('2025-12-31T19:00:00.000Z'),
      end: new Date('2026-12-31T19:00:00.000Z'),
    })
  })
  it('invalid anchor', () => {
    expect(periodRange('day', 'nope')).toBeNull()
  })
})

describe('tashkentDateKey / lastDays / dateSpan', () => {
  it('shifts late UTC evening into the next Tashkent day', () => {
    expect(tashkentDateKey(new Date('2026-12-23T20:00:00.000Z'))).toBe('2026-12-24')
    expect(tashkentDateKey(new Date('2026-12-23T18:59:59.000Z'))).toBe('2026-12-23')
  })
  it('lists consecutive days oldest first', () => {
    expect(lastDays(3, new Date('2026-03-01T10:00:00.000Z'))).toEqual(['2026-02-27', '2026-02-28', '2026-03-01'])
  })
  it('inclusive to-date', () => {
    expect(dateSpan('2026-01-01', '2026-01-01')).toEqual({
      start: new Date('2025-12-31T19:00:00.000Z'),
      end: new Date('2026-01-01T19:00:00.000Z'),
    })
    expect(dateSpan('bad', undefined)).toEqual({ start: undefined, end: undefined })
  })
})
