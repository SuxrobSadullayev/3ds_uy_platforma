import { timingSafeEqual } from 'node:crypto'

/** Payme Merchant API (JSON-RPC 2.0) protocol helpers. Pure — no DB, no Next. */

export const PAYME_TIMEOUT_MS = 12 * 60 * 60 * 1000

/** Transaction states per Payme spec. */
export const PaymeState = {
  Created: 1,
  Performed: 2,
  CancelledBeforePerform: -1,
  CancelledAfterPerform: -2,
} as const
export type PaymeStateValue = (typeof PaymeState)[keyof typeof PaymeState]

/** Cancel reason 4: transaction cancelled by timeout. */
export const PAYME_REASON_TIMEOUT = 4

export const PaymeErrorCode = {
  ParseError: -32700,
  InvalidRequest: -32600,
  MethodNotFound: -32601,
  InsufficientPrivilege: -32504,
  InternalError: -32400,
  WrongAmount: -31001,
  TransactionNotFound: -31003,
  CannotCancel: -31007,
  CannotPerform: -31008,
  AccountNotFound: -31050,
  AccountBusy: -31099,
} as const

type Localized = { uz: string; ru: string; en: string }

const MESSAGES: Record<number, Localized> = {
  [PaymeErrorCode.ParseError]: { uz: "JSON noto'g'ri", ru: 'Ошибка разбора JSON', en: 'Parse error' },
  [PaymeErrorCode.InvalidRequest]: { uz: "So'rov noto'g'ri", ru: 'Неверный запрос', en: 'Invalid request' },
  [PaymeErrorCode.MethodNotFound]: { uz: 'Metod topilmadi', ru: 'Метод не найден', en: 'Method not found' },
  [PaymeErrorCode.InsufficientPrivilege]: { uz: "Ruxsat yo'q", ru: 'Недостаточно привилегий', en: 'Insufficient privilege' },
  [PaymeErrorCode.InternalError]: { uz: 'Tizim xatosi', ru: 'Системная ошибка', en: 'Internal error' },
  [PaymeErrorCode.WrongAmount]: { uz: "Summa noto'g'ri", ru: 'Неверная сумма', en: 'Wrong amount' },
  [PaymeErrorCode.TransactionNotFound]: { uz: 'Tranzaksiya topilmadi', ru: 'Транзакция не найдена', en: 'Transaction not found' },
  [PaymeErrorCode.CannotCancel]: { uz: "Tranzaksiyani bekor qilib bo'lmaydi", ru: 'Невозможно отменить транзакцию', en: 'Unable to cancel transaction' },
  [PaymeErrorCode.CannotPerform]: { uz: "Amalni bajarib bo'lmaydi", ru: 'Невозможно выполнить операцию', en: 'Unable to perform operation' },
  [PaymeErrorCode.AccountNotFound]: { uz: "To'lov topilmadi", ru: 'Платёж не найден', en: 'Payment not found' },
  [PaymeErrorCode.AccountBusy]: { uz: "To'lov boshqa tranzaksiyada band", ru: 'Платёж ожидает другую транзакцию', en: 'Payment is awaiting another transaction' },
}

export type PaymeError = { code: number; message: Localized; data?: string }

export function paymeError(code: number, data?: string): PaymeError {
  return { code, message: MESSAGES[code] ?? MESSAGES[PaymeErrorCode.InternalError]!, ...(data ? { data } : {}) }
}

export type RpcId = string | number | null

export function rpcResult(id: RpcId, result: unknown): { jsonrpc: '2.0'; id: RpcId; result: unknown } {
  return { jsonrpc: '2.0', id, result }
}

export function rpcError(id: RpcId, error: PaymeError): { jsonrpc: '2.0'; id: RpcId; error: PaymeError } {
  return { jsonrpc: '2.0', id, error }
}

/**
 * Checks the `Authorization: Basic base64(Paycom:<key>)` header Payme sends.
 * Constant-time comparison of the key; any malformed header fails.
 */
export function checkPaymeAuth(header: string | null | undefined, secretKey: string): boolean {
  if (!header || !secretKey) return false
  const m = /^Basic\s+([A-Za-z0-9+/=]+)$/.exec(header.trim())
  if (!m?.[1]) return false
  const decoded = Buffer.from(m[1], 'base64').toString('utf8')
  const sep = decoded.indexOf(':')
  if (sep < 0) return false
  const login = decoded.slice(0, sep)
  const key = Buffer.from(decoded.slice(sep + 1))
  const expected = Buffer.from(secretKey)
  return login === 'Paycom' && key.length === expected.length && timingSafeEqual(key, expected)
}

/** so'm -> tiyin (1 so'm = 100 tiyin) */
export function somToTiyin(som: number): number {
  return som * 100
}

/** tiyin -> whole so'm; null when the amount is not a whole number of so'm or not a positive safe integer. */
export function tiyinToSom(tiyin: unknown): number | null {
  if (typeof tiyin !== 'number' || !Number.isSafeInteger(tiyin) || tiyin <= 0 || tiyin % 100 !== 0) return null
  return tiyin / 100
}

/** Payme transaction state kept in payments.provider_meta. */
export type PaymeMeta = {
  paymeState: PaymeStateValue
  /** Payme's own creation time (ms) from CreateTransaction.params.time */
  paymeTime: number
  createTime: number
  performTime: number
  cancelTime: number
  reason: number | null
}

const STATES = new Set<number>(Object.values(PaymeState))

export function readPaymeMeta(meta: Record<string, string | number | null> | null | undefined): PaymeMeta | null {
  if (!meta || typeof meta.paymeState !== 'number' || !STATES.has(meta.paymeState)) return null
  const num = (v: unknown) => (typeof v === 'number' ? v : 0)
  return {
    paymeState: meta.paymeState as PaymeStateValue,
    paymeTime: num(meta.paymeTime),
    createTime: num(meta.createTime),
    performTime: num(meta.performTime),
    cancelTime: num(meta.cancelTime),
    reason: typeof meta.reason === 'number' ? meta.reason : null,
  }
}

export function isPaymeTimedOut(meta: PaymeMeta, now: number): boolean {
  return meta.paymeState === PaymeState.Created && now - meta.createTime > PAYME_TIMEOUT_MS
}

/** Our payment status that corresponds to a Payme state. */
export function paymentStatusForPaymeState(state: PaymeStateValue): 'pending' | 'paid' | 'failed' | 'refunded' {
  switch (state) {
    case PaymeState.Created:
      return 'pending'
    case PaymeState.Performed:
      return 'paid'
    case PaymeState.CancelledBeforePerform:
      return 'failed'
    case PaymeState.CancelledAfterPerform:
      return 'refunded'
  }
}

/** Shape returned by CheckTransaction and GetStatement items. */
export function paymeTransactionView(paymentId: string, meta: PaymeMeta) {
  return {
    create_time: meta.createTime,
    perform_time: meta.performTime,
    cancel_time: meta.cancelTime,
    transaction: paymentId,
    state: meta.paymeState,
    reason: meta.reason,
  }
}
