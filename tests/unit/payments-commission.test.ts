import { describe, expect, it } from 'vitest'
import { computeCommission } from '@/lib/payments/commission'

describe('computeCommission', () => {
  it('splits platform and realtor commission from the seller payout', () => {
    expect(computeCommission(1_250_000_000, 2, 1)).toEqual({
      amount: 1_250_000_000,
      commissionPercent: 2,
      commissionAmount: 25_000_000,
      realtorCommissionPercent: 1,
      realtorCommissionAmount: 12_500_000,
      sellerPayout: 1_212_500_000,
    })
  })
  it('no realtor', () => {
    const c = computeCommission(333_333, 1.5, null)
    expect(c.realtorCommissionAmount).toBe(0)
    expect(c.commissionAmount).toBe(5000)
    expect(c.sellerPayout + c.commissionAmount).toBe(333_333)
  })
  it.each([
    [0, 2, null],
    [-1, 2, null],
    [1.5, 2, null],
    [100, -1, null],
    [100, 101, null],
    [100, 60, 50],
  ])('rejects %s/%s/%s', (a, p, r) => {
    expect(() => computeCommission(a, p, r)).toThrow(RangeError)
  })
})
