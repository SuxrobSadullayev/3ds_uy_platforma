import { describe, expect, it } from 'vitest'
import { annuityPayment, calculateRoi, irr, loanBalance, npv } from '@/lib/investor/roi'

describe('annuity', () => {
  it('matches the standard formula', () => {
    // 100M at 12%/yr for 12 months → 8 884 879
    expect(annuityPayment(100_000_000, 12, 12)).toBeCloseTo(8_884_878.8, 0)
    expect(annuityPayment(1200, 0, 12)).toBe(100)
    expect(annuityPayment(0, 10, 12)).toBe(0)
  })
  it('loan balance goes to zero', () => {
    expect(loanBalance(100_000_000, 12, 12, 0)).toBeCloseTo(100_000_000, 0)
    expect(loanBalance(100_000_000, 12, 12, 12)).toBe(0)
    expect(loanBalance(100_000_000, 12, 12, 6)).toBeGreaterThan(0)
  })
})

describe('irr', () => {
  it('finds the rate where NPV is zero', () => {
    const flows = [-1000, 300, 400, 500]
    const r = irr(flows)!
    expect(npv(r, flows)).toBeCloseTo(0, 4)
    expect(r).toBeCloseTo(0.0889633947, 6)
  })
  it('simple doubling over one period is 100%', () => {
    expect(irr([-100, 200])!).toBeCloseTo(1, 6)
  })
  it('returns null without a sign change', () => {
    expect(irr([100, 200])).toBeNull()
    expect(irr([-100, -5])).toBeNull()
  })
  it('handles negative IRR', () => {
    expect(irr([-100, 50, 40])!).toBeLessThan(0)
  })
})

describe('calculateRoi', () => {
  const base = {
    purchasePrice: 1_000_000_000,
    closingCosts: 20_000_000,
    renovation: 80_000_000,
    monthlyRent: 8_000_000,
    vacancyPercent: 0,
    annualOperatingCosts: 6_000_000,
    holdingYears: 5,
    appreciationPercent: 0,
    sellingCostPercent: 0,
    mortgage: null,
  }
  it('all-cash: cap rate, cash-on-cash, payback', () => {
    const r = calculateRoi(base)
    expect(r.initialInvestment).toBe(1_100_000_000)
    expect(r.annualNoi).toBe(90_000_000)
    expect(r.capRate).toBeCloseTo((90 / 1100) * 100, 6)
    expect(r.cashOnCash).toBeCloseTo(r.capRate, 6)
    // sold at purchase price: profit = 5×90M − renovation − closing
    expect(r.totalProfit).toBeCloseTo(5 * 90_000_000 - 100_000_000, 0)
    expect(r.paybackYears).toBeNull()
    expect(r.years).toHaveLength(5)
    expect(r.irr).not.toBeNull()
  })
  it('vacancy reduces income; appreciation raises sale value', () => {
    const r = calculateRoi({ ...base, vacancyPercent: 10, appreciationPercent: 10 })
    expect(r.annualNoi).toBeCloseTo(8_000_000 * 12 * 0.9 - 6_000_000, 0)
    expect(r.saleValue).toBeCloseTo(1_000_000_000 * 1.1 ** 5, 0)
  })
  it('mortgage: leverage reduces cash invested and adds debt service', () => {
    const r = calculateRoi({ ...base, mortgage: { downPaymentPercent: 30, annualRatePercent: 18, termYears: 10 } })
    expect(r.loanAmount).toBe(700_000_000)
    expect(r.initialInvestment).toBe(400_000_000)
    expect(r.years[0]!.debtService).toBeCloseTo(r.monthlyMortgagePayment * 12, 0)
    expect(r.years[4]!.loanBalance).toBeGreaterThan(0)
    expect(r.netSaleProceeds).toBeCloseTo(r.saleValue - r.years[4]!.loanBalance, 0)
  })
  it('payback is fractional years', () => {
    const r = calculateRoi({ ...base, closingCosts: 0, renovation: 0, purchasePrice: 180_000_000, holdingYears: 3 })
    expect(r.paybackYears).toBeCloseTo(2, 6)
  })
})
