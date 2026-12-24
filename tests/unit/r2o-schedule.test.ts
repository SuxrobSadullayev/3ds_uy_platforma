import { describe, expect, it } from 'vitest'
import { addMonthsClamped, buildR2oSchedule, buyoutAfter, equityPerPayment } from '@/lib/r2o/schedule'

describe('addMonthsClamped', () => {
  it('keeps the day of month', () => {
    expect(addMonthsClamped('2026-01-15', 1)).toBe('2026-02-15')
    expect(addMonthsClamped('2026-11-15', 2)).toBe('2027-01-15')
  })
  it('clamps to the month end and recovers afterwards', () => {
    expect(addMonthsClamped('2026-01-31', 1)).toBe('2026-02-28')
    expect(addMonthsClamped('2028-01-31', 1)).toBe('2028-02-29')
    expect(addMonthsClamped('2026-01-31', 2)).toBe('2026-03-31')
    expect(addMonthsClamped('2026-03-31', 1)).toBe('2026-04-30')
  })
  it('rejects invalid dates', () => {
    expect(() => addMonthsClamped('2026-02-30', 1)).toThrow(RangeError)
    expect(() => addMonthsClamped('26-1-1', 1)).toThrow(RangeError)
  })
})

describe('buildR2oSchedule', () => {
  it('credits equity and computes the buyout price', () => {
    const s = buildR2oSchedule({ lockedPrice: 600_000_000, monthlyPayment: 5_000_000, equityPercent: 30, termMonths: 24, startDate: '2026-01-31' })
    expect(s.rows).toHaveLength(24)
    expect(s.rows[0]).toEqual({ seq: 1, dueDate: '2026-01-31', amount: 5_000_000, equityCredit: 1_500_000, cumulativeEquity: 1_500_000, remainingBuyout: 598_500_000 })
    expect(s.rows[1]?.dueDate).toBe('2026-02-28')
    expect(s.rows[2]?.dueDate).toBe('2026-03-31')
    expect(s.totalEquity).toBe(36_000_000)
    expect(s.finalBuyoutPrice).toBe(564_000_000)
    expect(buyoutAfter(600_000_000, 5_000_000, 30, 24)).toBe(s.finalBuyoutPrice)
  })
  it('floors the buyout price at 0', () => {
    const s = buildR2oSchedule({ lockedPrice: 10_000_000, monthlyPayment: 4_000_000, equityPercent: 100, termMonths: 4, startDate: '2026-05-01' })
    expect(s.rows.map((r) => r.equityCredit)).toEqual([4_000_000, 4_000_000, 2_000_000, 0])
    expect(s.finalBuyoutPrice).toBe(0)
    expect(buyoutAfter(10_000_000, 4_000_000, 100, 4)).toBe(0)
  })
  it('handles 0% equity', () => {
    const s = buildR2oSchedule({ lockedPrice: 100, monthlyPayment: 10, equityPercent: 0, termMonths: 2, startDate: '2026-05-01' })
    expect(s.finalBuyoutPrice).toBe(100)
  })
  it('rounds equity down to whole so\'m', () => {
    expect(equityPerPayment(3_333_333, 30)).toBe(999_999)
  })
  it('rejects bad input', () => {
    expect(() => buildR2oSchedule({ lockedPrice: 1, monthlyPayment: 0, equityPercent: 30, termMonths: 1, startDate: '2026-01-01' })).toThrow(RangeError)
    expect(() => buildR2oSchedule({ lockedPrice: 1, monthlyPayment: 1, equityPercent: 101, termMonths: 1, startDate: '2026-01-01' })).toThrow(RangeError)
    expect(() => buildR2oSchedule({ lockedPrice: 1, monthlyPayment: 1, equityPercent: 30, termMonths: 0, startDate: '2026-01-01' })).toThrow(RangeError)
  })
})
