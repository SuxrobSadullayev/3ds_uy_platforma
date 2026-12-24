import { describe, expect, it } from 'vitest'
import { calendarRange, parseTashkentLocal, tashkentDateKey, toTashkentLocalInput } from '@/lib/realtor/calendar'
import { conversionRate, toCsv } from '@/lib/realtor/csv'

describe('toCsv', () => {
  it('neutralises formula injection and quotes special characters', () => {
    const csv = toCsv(['a', 'b'], [['=HYPERLINK("x")', '+1'], ['-2', '@cmd'], ['a,b', 'line\nbreak'], [5, null]])
    const lines = csv.replace(/^\uFEFF/, '').split('\r\n')
    expect(lines[0]).toBe('a,b')
    expect(lines[1]).toBe(`"'=HYPERLINK(""x"")",'+1`)
    expect(lines[2]).toBe(`'-2,'@cmd`)
    expect(lines[3]).toBe('"a,b","line\nbreak"')
    expect(lines[4]).toBe('5,')
  })
  it('keeps numbers numeric, incl. negatives', () => {
    expect(toCsv(['n'], [[-5]])).toContain('-5')
    expect(toCsv(['n'], [[-5]])).not.toContain("'-5")
  })
})

describe('conversionRate', () => {
  it('computes won / closed', () => {
    expect(conversionRate(3, 1)).toBe(0.75)
    expect(conversionRate(0, 0)).toBeNull()
  })
})

describe('Tashkent calendar', () => {
  it('maps instants to Tashkent dates', () => {
    expect(tashkentDateKey(new Date('2026-12-24T19:30:00Z'))).toBe('2026-12-25')
    expect(tashkentDateKey(new Date('2026-12-24T18:59:00Z'))).toBe('2026-12-24')
  })
  it('round-trips datetime-local values', () => {
    const d = parseTashkentLocal('2026-12-24T10:15')
    expect(d?.toISOString()).toBe('2026-12-24T05:15:00.000Z')
    expect(d && toTashkentLocalInput(d)).toBe('2026-12-24T10:15')
    expect(parseTashkentLocal('garbage')).toBeNull()
  })
  it('builds a Monday-based week', () => {
    const r = calendarRange('week', '2026-12-24', '2026-01-01')
    expect(r.days[0]).toBe('2026-12-21')
    expect(r.days).toHaveLength(7)
    expect(r.start.toISOString()).toBe('2026-12-20T19:00:00.000Z')
    expect(r.end.toISOString()).toBe('2026-12-27T19:00:00.000Z')
    expect(r.prev).toBe('2026-12-14')
    expect(r.next).toBe('2026-12-28')
  })
  it('builds a month and falls back to today on bad anchors', () => {
    const r = calendarRange('month', 'nope', '2028-02-10')
    expect(r.days).toHaveLength(29)
    expect(r.first).toBe('2028-02-01')
    expect(r.prev).toBe('2028-01-01')
    expect(r.next).toBe('2028-03-01')
    expect(calendarRange('month', '2026-02-31', '2026-05-05').first).toBe('2026-05-01')
  })
})
