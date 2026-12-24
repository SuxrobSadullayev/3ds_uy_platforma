import { describe, expect, it } from 'vitest'
import { allowedActions, canDo, dealRole, stepIndex } from '@/server/deals/state'

describe('deal state machine', () => {
  it('buyer pays escrow only while initiated', () => {
    expect(canDo('payEscrow', 'initiated', 'buyer')).toBe(true)
    expect(canDo('payEscrow', 'initiated', 'seller')).toBe(false)
    expect(canDo('payEscrow', 'escrow_funded', 'buyer')).toBe(false)
  })
  it('both parties may cancel before signing, nobody after', () => {
    for (const s of ['initiated', 'escrow_funded'] as const) {
      expect(canDo('cancel', s, 'buyer')).toBe(true)
      expect(canDo('cancel', s, 'seller')).toBe(true)
      expect(canDo('cancel', s, 'realtor')).toBe(false)
      expect(canDo('cancel', s, 'admin')).toBe(false)
    }
    for (const s of ['signed', 'completed', 'cancelled'] as const) {
      expect(canDo('cancel', s, 'buyer')).toBe(false)
      expect(canDo('cancel', s, 'seller')).toBe(false)
    }
  })
  it('only the seller confirms the handover of a signed deal', () => {
    expect(allowedActions('signed', 'seller')).toEqual(['confirmHandover'])
    expect(allowedActions('signed', 'buyer')).toEqual([])
    expect(allowedActions('completed', 'seller')).toEqual([])
  })
  it('resolves the role of a user', () => {
    const deal = { buyerId: 'b', sellerId: 's', realtorId: 'r' }
    expect(dealRole(deal, 'b', false)).toBe('buyer')
    expect(dealRole(deal, 's', true)).toBe('seller')
    expect(dealRole(deal, 'r', false)).toBe('realtor')
    expect(dealRole(deal, 'x', true)).toBe('admin')
    expect(dealRole(deal, 'x', false)).toBeNull()
  })
  it('timeline index', () => {
    expect(stepIndex('initiated')).toBe(0)
    expect(stepIndex('completed')).toBe(3)
    expect(stepIndex('cancelled')).toBe(-1)
  })
})
