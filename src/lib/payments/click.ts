import { createHash, timingSafeEqual } from 'node:crypto'

/** Click SHOP API (Prepare / Complete) protocol helpers. Pure — no DB, no Next. */

export const ClickError = {
  Success: 0,
  SignFailed: -1,
  WrongAmount: -2,
  ActionNotFound: -3,
  AlreadyPaid: -4,
  NotFound: -5,
  TransactionNotFound: -6,
  UpdateFailed: -7,
  BadRequest: -8,
  Cancelled: -9,
} as const
export type ClickErrorCode = (typeof ClickError)[keyof typeof ClickError]

export const CLICK_ERROR_NOTE: Record<ClickErrorCode, string> = {
  [ClickError.Success]: 'Success',
  [ClickError.SignFailed]: 'SIGN CHECK FAILED!',
  [ClickError.WrongAmount]: 'Incorrect parameter amount',
  [ClickError.ActionNotFound]: 'Action not found',
  [ClickError.AlreadyPaid]: 'Already paid',
  [ClickError.NotFound]: 'User does not exist',
  [ClickError.TransactionNotFound]: 'Transaction does not exist',
  [ClickError.UpdateFailed]: 'Failed to update user',
  [ClickError.BadRequest]: 'Error in request from click',
  [ClickError.Cancelled]: 'Transaction cancelled',
}

export type ClickRequest = {
  click_trans_id: string
  service_id: string
  click_paydoc_id: string
  merchant_trans_id: string
  merchant_prepare_id?: string
  amount: string
  action: string
  error: string
  error_note: string
  sign_time: string
  sign_string: string
}

const REQUIRED = ['click_trans_id', 'service_id', 'click_paydoc_id', 'merchant_trans_id', 'amount', 'action', 'error', 'sign_time', 'sign_string'] as const

/** Parses a form-urlencoded Click request; null when a required field is missing. */
export function parseClickRequest(params: URLSearchParams, complete: boolean): ClickRequest | null {
  for (const k of REQUIRED) if (!params.get(k)) return null
  if (complete && !params.get('merchant_prepare_id')) return null
  const get = (k: string) => params.get(k) ?? ''
  return {
    click_trans_id: get('click_trans_id'),
    service_id: get('service_id'),
    click_paydoc_id: get('click_paydoc_id'),
    merchant_trans_id: get('merchant_trans_id'),
    merchant_prepare_id: complete ? get('merchant_prepare_id') : undefined,
    amount: get('amount'),
    action: get('action'),
    error: get('error'),
    error_note: get('error_note'),
    sign_time: get('sign_time'),
    sign_string: get('sign_string'),
  }
}

/**
 * md5(click_trans_id + service_id + SECRET_KEY + merchant_trans_id + [merchant_prepare_id] + amount + action + sign_time)
 * merchant_prepare_id takes part only in the Complete request.
 */
export function clickSignString(r: ClickRequest, secretKey: string): string {
  const parts = [r.click_trans_id, r.service_id, secretKey, r.merchant_trans_id]
  if (r.merchant_prepare_id !== undefined) parts.push(r.merchant_prepare_id)
  parts.push(r.amount, r.action, r.sign_time)
  return createHash('md5').update(parts.join('')).digest('hex')
}

export function verifyClickSign(r: ClickRequest, secretKey: string): boolean {
  const expected = Buffer.from(clickSignString(r, secretKey))
  const got = Buffer.from(r.sign_string.toLowerCase())
  return got.length === expected.length && timingSafeEqual(got, expected)
}

/** Click sends "1000", "1000.0" or "1000.00"; true when it equals our whole-so'm amount exactly. */
export function clickAmountMatches(amount: string, expectedSom: number): boolean {
  if (!/^\d+(\.\d{1,2})?$/.test(amount)) return false
  const [whole, frac = ''] = amount.split('.')
  return /^0*$/.test(frac) && Number(whole) === expectedSom
}

/**
 * Click expects merchant_prepare_id to be an integer, our payment ids are UUIDs.
 * Derive a stable 31-bit handle from the UUID; Complete is cross-checked against it together with merchant_trans_id.
 */
export function clickPrepareId(paymentId: string): number {
  const hex = paymentId.replace(/-/g, '').slice(0, 8)
  return (Number.parseInt(hex, 16) & 0x7fffffff) || 1
}

export function clickResponse(
  r: Pick<ClickRequest, 'click_trans_id' | 'merchant_trans_id'>,
  error: ClickErrorCode,
  extra: { merchant_prepare_id?: number; merchant_confirm_id?: number } = {},
) {
  return { click_trans_id: r.click_trans_id, merchant_trans_id: r.merchant_trans_id, ...extra, error, error_note: CLICK_ERROR_NOTE[error] }
}
