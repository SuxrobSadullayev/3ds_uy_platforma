import { describe, expect, it } from 'vitest'
import {
  PAYME_TIMEOUT_MS,
  PaymeErrorCode,
  PaymeState,
  checkPaymeAuth,
  isPaymeTimedOut,
  paymeError,
  paymentStatusForPaymeState,
  readPaymeMeta,
  somToTiyin,
  tiyinToSom,
} from '@/lib/payments/payme'

const key = 'Secr3t&Key#from%Payme'
const basic = (s: string) => `Basic ${Buffer.from(s).toString('base64')}`

describe('checkPaymeAuth', () => {
  it('accepts Paycom:<key>', () => {
    expect(checkPaymeAuth(basic(`Paycom:${key}`), key)).toBe(true)
  })
  it.each([
    [null],
    [''],
    ['Bearer abc'],
    [basic(`Paycom:${key}x`)],
    [basic(`paycom:${key}`)],
    [basic(`Other:${key}`)],
    [basic(key)],
    ['Basic !!!notbase64'],
  ])('rejects %s', (h) => {
    expect(checkPaymeAuth(h, key)).toBe(false)
  })
  it('rejects everything when no key is configured', () => {
    expect(checkPaymeAuth(basic('Paycom:'), '')).toBe(false)
  })
  it('allows a colon inside the key', () => {
    expect(checkPaymeAuth(basic('Paycom:a:b'), 'a:b')).toBe(true)
  })
})

describe('amount conversion', () => {
  it('so\'m -> tiyin', () => {
    expect(somToTiyin(1_250_000)).toBe(125_000_000)
  })
  it.each([
    [125_000_000, 1_250_000],
    [100, 1],
    [150, null],
    [0, null],
    [-100, null],
    [1.5, null],
    ['100', null],
  ])('tiyinToSom(%s) = %s', (t, s) => {
    expect(tiyinToSom(t)).toBe(s)
  })
})

describe('meta & states', () => {
  const now = 1_700_000_000_000
  const meta = { paymeState: 1, paymeTime: now, createTime: now, performTime: 0, cancelTime: 0, reason: null }
  it('reads stored meta', () => {
    expect(readPaymeMeta(meta)).toEqual(meta)
    expect(readPaymeMeta(null)).toBeNull()
    expect(readPaymeMeta({ clickTransId: '1' })).toBeNull()
    expect(readPaymeMeta({ paymeState: 3 })).toBeNull()
  })
  it('detects the 12h timeout only for created transactions', () => {
    const m = readPaymeMeta(meta)!
    expect(isPaymeTimedOut(m, now + PAYME_TIMEOUT_MS)).toBe(false)
    expect(isPaymeTimedOut(m, now + PAYME_TIMEOUT_MS + 1)).toBe(true)
    expect(isPaymeTimedOut({ ...m, paymeState: PaymeState.Performed }, now + PAYME_TIMEOUT_MS * 2)).toBe(false)
  })
  it('maps states to payment statuses', () => {
    expect(paymentStatusForPaymeState(PaymeState.Created)).toBe('pending')
    expect(paymentStatusForPaymeState(PaymeState.Performed)).toBe('paid')
    expect(paymentStatusForPaymeState(PaymeState.CancelledBeforePerform)).toBe('failed')
    expect(paymentStatusForPaymeState(PaymeState.CancelledAfterPerform)).toBe('refunded')
  })
  it('builds localized errors', () => {
    const e = paymeError(PaymeErrorCode.WrongAmount)
    expect(e.code).toBe(-31001)
    expect(e.message.ru).toBe('Неверная сумма')
    expect(paymeError(PaymeErrorCode.AccountNotFound, 'payment_id').data).toBe('payment_id')
    expect(paymeError(-1).message.en).toBe('Internal error')
  })
})
