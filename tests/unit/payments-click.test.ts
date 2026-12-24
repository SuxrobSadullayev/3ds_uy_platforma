import { createHash } from 'node:crypto'
import { describe, expect, it } from 'vitest'
import { ClickError, clickAmountMatches, clickPrepareId, clickResponse, clickSignString, parseClickRequest, verifyClickSign } from '@/lib/payments/click'

const secret = 'clickSecret'
const md5 = (s: string) => createHash('md5').update(s).digest('hex')
const base = {
  click_trans_id: '2032442',
  service_id: '12345',
  click_paydoc_id: '1998877',
  merchant_trans_id: '3f2504e0-4f89-11d3-9a0c-0305e82c3301',
  amount: '1000.00',
  error: '0',
  error_note: 'Success',
  sign_time: '2026-12-24 10:00:00',
}

function form(extra: Record<string, string>) {
  return new URLSearchParams({ ...base, ...extra })
}

describe('Click sign_string', () => {
  it('prepare: md5(click_trans_id service_id SECRET merchant_trans_id amount action sign_time)', () => {
    const expected = md5(`2032442${'12345'}${secret}${base.merchant_trans_id}1000.000${base.sign_time}`)
    const r = parseClickRequest(form({ action: '0', sign_string: expected }), false)!
    expect(clickSignString(r, secret)).toBe(expected)
    expect(verifyClickSign(r, secret)).toBe(true)
    expect(verifyClickSign({ ...r, sign_string: expected.toUpperCase() }, secret)).toBe(true)
    expect(verifyClickSign(r, 'wrong')).toBe(false)
    expect(verifyClickSign({ ...r, amount: '1.00' }, secret)).toBe(false)
  })

  it('complete includes merchant_prepare_id', () => {
    const expected = md5(`2032442${'12345'}${secret}${base.merchant_trans_id}77${'1000.00'}1${base.sign_time}`)
    const r = parseClickRequest(form({ action: '1', merchant_prepare_id: '77', sign_string: expected }), true)!
    expect(verifyClickSign(r, secret)).toBe(true)
  })

  it('rejects malformed signatures without throwing', () => {
    const r = parseClickRequest(form({ action: '0', sign_string: 'short' }), false)!
    expect(verifyClickSign(r, secret)).toBe(false)
  })
})

describe('parseClickRequest', () => {
  it('requires fields', () => {
    expect(parseClickRequest(new URLSearchParams({ click_trans_id: '1' }), false)).toBeNull()
    expect(parseClickRequest(form({ action: '1', sign_string: 'x' }), true)).toBeNull()
    expect(parseClickRequest(form({ action: '0', sign_string: 'x' }), false)).not.toBeNull()
  })
})

describe('clickAmountMatches', () => {
  it.each([
    ['1000', 1000, true],
    ['1000.0', 1000, true],
    ['1000.00', 1000, true],
    ['1000.50', 1000, false],
    ['999.99', 1000, false],
    ['1e3', 1000, false],
    ['-1000', 1000, false],
    ['', 1000, false],
    ['1000.001', 1000, false],
  ])('%s vs %i -> %s', (a, n, ok) => {
    expect(clickAmountMatches(a, n)).toBe(ok)
  })
})

describe('clickPrepareId / response', () => {
  it('is a stable positive 31-bit integer', () => {
    const id = clickPrepareId(base.merchant_trans_id)
    expect(id).toBe(0x3f2504e0)
    expect(clickPrepareId(base.merchant_trans_id)).toBe(id)
    expect(clickPrepareId('ffffffff-0000-0000-0000-000000000000')).toBe(0x7fffffff)
    expect(clickPrepareId('00000000-0000-0000-0000-000000000000')).toBe(1)
  })
  it('response carries error code and note', () => {
    expect(clickResponse(base, ClickError.AlreadyPaid)).toEqual({
      click_trans_id: base.click_trans_id,
      merchant_trans_id: base.merchant_trans_id,
      error: -4,
      error_note: 'Already paid',
    })
  })
})
