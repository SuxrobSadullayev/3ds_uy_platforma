import { describe, expect, it } from 'vitest'
import { APPOINTMENT_SLOTS, canHostTransition, tashkentParts, validateSlot } from '@/lib/catalog/appointments'
import { effectivePrice, isAllowedTourUrl, maskPhone, parseCompareIds, pricePerM2 } from '@/lib/catalog/pricing'

const NOW = new Date('2027-01-10T06:00:00Z') // 11:00 in Tashkent

describe('effectivePrice', () => {
  it('applies an active discount', () => {
    const r = effectivePrice({ price: 1_000_000, discountPercent: 10, discountUntil: new Date('2027-02-01') }, NOW)
    expect(r).toMatchObject({ price: 900_000, original: 1_000_000, discountPercent: 10 })
  })
  it('ignores expired, zero and invalid discounts', () => {
    expect(effectivePrice({ price: 500, discountPercent: 10, discountUntil: '2027-01-01T00:00:00Z' }, NOW).price).toBe(500)
    expect(effectivePrice({ price: 500, discountPercent: 0, discountUntil: null }, NOW).price).toBe(500)
    expect(effectivePrice({ price: 500, discountPercent: 100, discountUntil: null }, NOW).price).toBe(500)
  })
  it('treats a discount without deadline as active', () => {
    expect(effectivePrice({ price: 333, discountPercent: 50, discountUntil: null }, NOW).price).toBe(167)
  })
})

describe('pricePerM2', () => {
  it('rounds and guards zero area', () => {
    expect(pricePerM2(1_000_000, 3)).toBe(333_333)
    expect(pricePerM2(1_000_000, 0)).toBeNull()
  })
})

describe('maskPhone', () => {
  it('masks the middle digits', () => {
    expect(maskPhone('+998901234567')).toBe('+998 90 *** ** 67')
    expect(maskPhone('12345')).toBe('***45')
  })
})

describe('isAllowedTourUrl', () => {
  it.each([
    ['https://my.matterport.com/show/?m=abc', true],
    ['https://app.cloudpano.com/tours/x', true],
    ['https://cloudpano.com/x', true],
    ['http://my.matterport.com/show', false],
    ['https://evil.com/my.matterport.com', false],
    ['https://cloudpano.com.evil.com/', false],
    ['https://user:pw@my.matterport.com/', false],
    ['javascript:alert(1)', false],
    [null, false],
  ])('%s -> %s', (url, ok) => {
    expect(isAllowedTourUrl(url)).toBe(ok)
  })
})

describe('parseCompareIds', () => {
  const a = '11111111-1111-4111-8111-111111111111'
  const b = '22222222-2222-4222-8222-222222222222'
  const c = '33333333-3333-4333-8333-333333333333'
  const d = '44444444-4444-4444-8444-444444444444'
  it('keeps up to 3 unique valid ids', () => {
    expect(parseCompareIds(`${a},bad,${a.toUpperCase()},${b},${c},${d}`)).toEqual([a, b, c])
    expect(parseCompareIds(undefined)).toEqual([])
  })
})

describe('appointment slots', () => {
  it('has slots from 09:00 to 19:30', () => {
    expect(APPOINTMENT_SLOTS[0]).toBe('09:00')
    expect(APPOINTMENT_SLOTS.at(-1)).toBe('19:30')
  })
  it('converts Tashkent wall time', () => {
    const r = validateSlot('2027-01-10', '12:00', NOW)
    expect(r.ok && r.at.toISOString()).toBe('2027-01-10T07:00:00.000Z')
    expect(tashkentParts(new Date('2027-01-10T19:30:00Z'))).toEqual({ date: '2027-01-11', time: '00:30' })
  })
  it('rejects past, far, off-hours and malformed slots', () => {
    expect(validateSlot('2027-01-10', '10:30', NOW)).toEqual({ ok: false, error: 'past' })
    expect(validateSlot('2027-03-20', '10:00', NOW)).toEqual({ ok: false, error: 'too_far' })
    expect(validateSlot('2027-01-11', '20:00', NOW)).toEqual({ ok: false, error: 'outside_hours' })
    expect(validateSlot('2027-01-11', '10:15', NOW)).toEqual({ ok: false, error: 'outside_hours' })
    expect(validateSlot('2027-02-31', '10:00', NOW)).toEqual({ ok: false, error: 'invalid' })
    expect(validateSlot('tomorrow', '10:00', NOW)).toEqual({ ok: false, error: 'invalid' })
  })
  it('limits host transitions', () => {
    const past = new Date('2027-01-09T00:00:00Z')
    const future = new Date('2027-01-12T00:00:00Z')
    expect(canHostTransition('requested', 'confirmed', future, NOW)).toBe(true)
    expect(canHostTransition('requested', 'completed', past, NOW)).toBe(false)
    expect(canHostTransition('confirmed', 'completed', future, NOW)).toBe(false)
    expect(canHostTransition('confirmed', 'completed', past, NOW)).toBe(true)
    expect(canHostTransition('cancelled', 'confirmed', future, NOW)).toBe(false)
  })
})
