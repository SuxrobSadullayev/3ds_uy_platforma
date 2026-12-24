import { describe, expect, it } from 'vitest'
import { parseReportRange } from '@/lib/auction/report'

const NOW = new Date('2026-12-24T20:00:00Z') // 2026-12-25 01:00 in Tashkent

describe('parseReportRange', () => {
  it('defaults to the current Tashkent year up to today (inclusive)', () => {
    const r = parseReportRange(undefined, undefined, NOW)
    expect(r.fromInput).toBe('2026-01-01')
    expect(r.toInput).toBe('2026-12-25')
    expect(r.from.toISOString()).toBe('2025-12-31T19:00:00.000Z')
    expect(r.to.toISOString()).toBe('2026-12-25T19:00:00.000Z')
  })
  it('accepts a valid range', () => {
    const r = parseReportRange('2026-03-01', '2026-03-31', NOW)
    expect(r.from.toISOString()).toBe('2026-02-28T19:00:00.000Z')
    expect(r.to.toISOString()).toBe('2026-03-31T19:00:00.000Z')
  })
  it.each([
    ['2026-03-31', '2026-03-01'],
    ['bad', '2026-03-01'],
    ['2026-02-30', '2026-03-01'],
    ['2010-01-01', '2026-01-01'],
  ])('falls back on %s..%s', (from, to) => {
    expect(parseReportRange(from, to, NOW).fromInput).toBe('2026-01-01')
  })
})
