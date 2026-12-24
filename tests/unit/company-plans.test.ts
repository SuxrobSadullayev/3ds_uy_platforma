import { describe, expect, it } from 'vitest'
import { canOccupySlot, decideSubscription, effectivePlan, PLANS } from '@/lib/company/plans'

const now = new Date('2026-06-01T00:00:00Z')
const future = new Date('2026-06-20T00:00:00Z')
const past = new Date('2026-05-01T00:00:00Z')

describe('plans', () => {
  it('prices are whole so\'m', () => {
    expect(PLANS.standard.monthlyPrice).toBe(1_300_000)
    expect(PLANS.pro.monthlyPrice).toBe(3_900_000)
  })

  it('pro limits need an unexpired paid period', () => {
    expect(effectivePlan({ plan: 'pro', planUntil: future }, now)).toBe('pro')
    expect(effectivePlan({ plan: 'pro', planUntil: past }, now)).toBe('standard')
    expect(effectivePlan({ plan: 'pro', planUntil: null }, now)).toBe('standard')
    expect(effectivePlan({ plan: 'standard', planUntil: future }, now)).toBe('standard')
  })

  it('standard allows 10 slots, pro is unlimited', () => {
    expect(canOccupySlot('standard', 9)).toBe(true)
    expect(canOccupySlot('standard', 10)).toBe(false)
    expect(canOccupySlot('pro', 10_000)).toBe(true)
  })

  it('stores a plan switch only when no paid period runs', () => {
    expect(decideSubscription({ plan: 'standard', planUntil: null }, 'pro', now)).toEqual({ ok: true, setPlan: true, amount: 3_900_000 })
    expect(decideSubscription({ plan: 'standard', planUntil: past }, 'standard', now)).toEqual({ ok: true, setPlan: false, amount: 1_300_000 })
    expect(decideSubscription({ plan: 'pro', planUntil: future }, 'pro', now)).toEqual({ ok: true, setPlan: false, amount: 3_900_000 })
    expect(decideSubscription({ plan: 'standard', planUntil: future }, 'pro', now)).toEqual({ ok: false, reason: 'planLocked', until: future })
  })
})
