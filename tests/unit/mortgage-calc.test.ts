import { describe, expect, it } from 'vitest'
import { amortizationSchedule, dti, ltv, monthlyPayment, totalInterest, yearlySummary } from '@/lib/mortgage/calc'
import { canBankMove, checkApplication, minDownPayment } from '@/lib/mortgage/rules'

describe('monthlyPayment', () => {
  it('matches the annuity formula', () => {
    // 100M at 12%/yr for 12 months → 8 884 879 (standard annuity table)
    expect(monthlyPayment(100_000_000, 12, 12)).toBe(8_884_879)
  })
  it('splits evenly at 0%', () => {
    expect(monthlyPayment(1_200_000, 0, 12)).toBe(100_000)
    expect(monthlyPayment(1_000_000, 0, 3)).toBe(333_334)
  })
  it('is 0 for a zero principal', () => {
    expect(monthlyPayment(0, 18, 120)).toBe(0)
  })
  it('rejects invalid input', () => {
    expect(() => monthlyPayment(-1, 10, 12)).toThrow(RangeError)
    expect(() => monthlyPayment(100, 10, 0)).toThrow(RangeError)
    expect(() => monthlyPayment(100, 10, 1.5)).toThrow(RangeError)
    expect(() => monthlyPayment(100, -1, 12)).toThrow(RangeError)
  })
})

describe('amortizationSchedule', () => {
  it('pays the principal off exactly', () => {
    const rows = amortizationSchedule(350_000_000, 17.5, 240)
    expect(rows).toHaveLength(240)
    expect(rows.at(-1)?.balance).toBe(0)
    expect(rows.reduce((s, r) => s + r.principal, 0)).toBe(350_000_000)
    for (const r of rows) expect(r.payment).toBe(r.interest + r.principal)
  })
  it('has no interest at 0% and ends at 0', () => {
    const rows = amortizationSchedule(1_000_000, 0, 3)
    expect(rows.map((r) => r.principal)).toEqual([333_334, 333_334, 333_332])
    expect(totalInterest(1_000_000, 0, 3)).toBe(0)
  })
  it('totalInterest equals sum of payments minus principal', () => {
    const rows = amortizationSchedule(50_000_000, 20, 36)
    const paid = rows.reduce((s, r) => s + r.payment, 0)
    expect(totalInterest(50_000_000, 20, 36)).toBe(paid - 50_000_000)
  })
  it('summarises by year', () => {
    const years = yearlySummary(amortizationSchedule(12_000_000, 0, 24))
    expect(years).toHaveLength(2)
    expect(years[0]).toMatchObject({ year: 1, paid: 6_000_000, balance: 6_000_000 })
    expect(years[1]?.balance).toBe(0)
  })
})

describe('ratios', () => {
  it('computes DTI and LTV', () => {
    expect(dti(4_000_000, 10_000_000)).toBeCloseTo(0.4)
    expect(dti(1, 0)).toBeNull()
    expect(ltv(70, 100)).toBeCloseTo(0.7)
    expect(ltv(1, 0)).toBeNull()
  })
})

describe('application rules', () => {
  const product = { maxTermMonths: 240, minDownPaymentPercent: 20, maxAmount: 500_000_000 }
  const ok = { propertyPrice: 600_000_000, downPayment: 120_000_000, termMonths: 120, monthlyIncome: 15_000_000 }
  it('accepts a valid application', () => {
    expect(checkApplication(product, ok)).toBeNull()
  })
  it('enforces each rule', () => {
    expect(checkApplication(product, { ...ok, downPayment: 119_999_999 })).toBe('downPaymentMin')
    expect(checkApplication(product, { ...ok, downPayment: 600_000_000 })).toBe('downPaymentMax')
    expect(checkApplication(product, { ...ok, termMonths: 241 })).toBe('termMax')
    expect(checkApplication(product, { ...ok, termMonths: 3 })).toBe('termMin')
    expect(checkApplication(product, { ...ok, propertyPrice: 800_000_000, downPayment: 200_000_000 })).toBe('amountMax')
    expect(checkApplication(product, { ...ok, monthlyIncome: 0 })).toBe('income')
    expect(checkApplication(product, { ...ok, propertyPrice: 0 })).toBe('price')
  })
  it('rounds the minimum down payment up', () => {
    expect(minDownPayment(1_000_001, 10)).toBe(100_001)
  })
  it('only allows forward bank transitions', () => {
    expect(canBankMove('submitted', 'reviewing')).toBe(true)
    expect(canBankMove('reviewing', 'approved')).toBe(true)
    expect(canBankMove('approved', 'rejected')).toBe(false)
    expect(canBankMove('withdrawn', 'reviewing')).toBe(false)
    expect(canBankMove('submitted', 'approved')).toBe(false)
  })
})
