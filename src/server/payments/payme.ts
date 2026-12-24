import 'server-only'
import { and, eq, sql } from 'drizzle-orm'
import { z } from 'zod'
import { getDb, schema, type Tx } from '@/lib/db'
import { env } from '@/lib/env'
import { audit } from '@/lib/audit'
import { markPaymentPaid, type Payment } from '@/lib/services/payments'
import {
  PAYME_REASON_TIMEOUT,
  PaymeErrorCode,
  PaymeState,
  checkPaymeAuth,
  isPaymeTimedOut,
  paymeError,
  paymeTransactionView,
  readPaymeMeta,
  rpcError,
  rpcResult,
  somToTiyin,
  tiyinToSom,
  type PaymeError,
  type PaymeMeta,
  type RpcId,
} from '@/lib/payments/payme'
import { reverseRefundedPayment } from './reverse'

/** Thrown inside a handler to answer with a Payme error and roll back; returned instead to answer with it and commit. */
class PaymeFault extends Error {
  constructor(public readonly error: PaymeError) {
    super(`payme ${error.code}`)
  }
}
const fault = (code: number, data?: string) => new PaymeFault(paymeError(code, data))

const account = z.object({ payment_id: z.string() })
const params = {
  CheckPerformTransaction: z.object({ amount: z.number(), account }),
  CreateTransaction: z.object({ id: z.string().min(1).max(64), time: z.number().int(), amount: z.number(), account }),
  PerformTransaction: z.object({ id: z.string().min(1).max(64) }),
  CancelTransaction: z.object({ id: z.string().min(1).max(64), reason: z.number().int() }),
  CheckTransaction: z.object({ id: z.string().min(1).max(64) }),
  GetStatement: z.object({ from: z.number().int(), to: z.number().int() }),
}
type Method = keyof typeof params

const isUuid = (v: string) => z.uuid().safeParse(v).success

function metaRecord(m: PaymeMeta): Record<string, number | null> {
  return { ...m }
}

/** Loads (and locks) the payment the Payme account points to and checks it can be paid with `amountTiyin`. */
async function payableAccount(tx: Tx, paymentId: string, amountTiyin: number): Promise<Payment> {
  if (!isUuid(paymentId)) throw fault(PaymeErrorCode.AccountNotFound, 'payment_id')
  const [p] = await tx.select().from(schema.payments).where(eq(schema.payments.id, paymentId)).for('update').limit(1)
  if (!p || p.provider !== 'payme') throw fault(PaymeErrorCode.AccountNotFound, 'payment_id')
  if (tiyinToSom(amountTiyin) !== p.amount) throw fault(PaymeErrorCode.WrongAmount)
  if (p.status !== 'pending') throw fault(PaymeErrorCode.AccountNotFound, 'payment_id')
  return p
}

async function byTransaction(tx: Tx, id: string): Promise<{ payment: Payment; meta: PaymeMeta }> {
  const [p] = await tx
    .select()
    .from(schema.payments)
    .where(and(eq(schema.payments.provider, 'payme'), eq(schema.payments.providerTxId, id)))
    .for('update')
    .limit(1)
  const meta = readPaymeMeta(p?.providerMeta)
  if (!p || !meta) throw fault(PaymeErrorCode.TransactionNotFound)
  return { payment: p, meta }
}

async function saveMeta(tx: Tx, paymentId: string, meta: PaymeMeta, status?: Payment['status']): Promise<void> {
  await tx
    .update(schema.payments)
    .set({ providerMeta: metaRecord(meta), ...(status ? { status } : {}) })
    .where(eq(schema.payments.id, paymentId))
}

/** Cancels a timed-out transaction (reason 4). The caller returns (not throws) the fault so this commits. */
async function cancelByTimeout(tx: Tx, payment: Payment, meta: PaymeMeta): Promise<PaymeFault> {
  await saveMeta(tx, payment.id, { ...meta, paymeState: PaymeState.CancelledBeforePerform, cancelTime: Date.now(), reason: PAYME_REASON_TIMEOUT }, 'failed')
  return fault(PaymeErrorCode.CannotPerform)
}

const handlers: { [M in Method]: (tx: Tx, p: z.infer<(typeof params)[M]>) => Promise<unknown> } = {
  async CheckPerformTransaction(tx, p) {
    await payableAccount(tx, p.account.payment_id, p.amount)
    return { allow: true }
  },

  async CreateTransaction(tx, p) {
    const [existing] = await tx
      .select()
      .from(schema.payments)
      .where(and(eq(schema.payments.provider, 'payme'), eq(schema.payments.providerTxId, p.id)))
      .for('update')
      .limit(1)
    const existingMeta = readPaymeMeta(existing?.providerMeta)
    if (existing && existingMeta) {
      if (existingMeta.paymeState !== PaymeState.Created) throw fault(PaymeErrorCode.CannotPerform)
      if (isPaymeTimedOut(existingMeta, Date.now())) return cancelByTimeout(tx, existing, existingMeta)
      return { create_time: existingMeta.createTime, transaction: existing.id, state: PaymeState.Created }
    }
    const payment = await payableAccount(tx, p.account.payment_id, p.amount)
    const current = readPaymeMeta(payment.providerMeta)
    // One-time account: another live Payme transaction already holds it.
    if (current && current.paymeState === PaymeState.Created && payment.providerTxId && payment.providerTxId !== p.id) {
      if (!isPaymeTimedOut(current, Date.now())) throw fault(PaymeErrorCode.AccountBusy, 'payment_id')
    }
    const meta: PaymeMeta = { paymeState: PaymeState.Created, paymeTime: p.time, createTime: Date.now(), performTime: 0, cancelTime: 0, reason: null }
    await tx.update(schema.payments).set({ providerTxId: p.id, providerMeta: metaRecord(meta) }).where(eq(schema.payments.id, payment.id))
    return { create_time: meta.createTime, transaction: payment.id, state: PaymeState.Created }
  },

  async PerformTransaction(tx, p) {
    const { payment, meta } = await byTransaction(tx, p.id)
    if (meta.paymeState === PaymeState.Performed) return { transaction: payment.id, perform_time: meta.performTime, state: PaymeState.Performed }
    if (meta.paymeState !== PaymeState.Created) throw fault(PaymeErrorCode.CannotPerform)
    if (isPaymeTimedOut(meta, Date.now())) return cancelByTimeout(tx, payment, meta)
    try {
      await markPaymentPaid(payment.id, p.id, tx)
    } catch (err) {
      console.error('[payme] perform failed', payment.id, err)
      throw fault(PaymeErrorCode.CannotPerform)
    }
    const performed: PaymeMeta = { ...meta, paymeState: PaymeState.Performed, performTime: Date.now() }
    await saveMeta(tx, payment.id, performed)
    return { transaction: payment.id, perform_time: performed.performTime, state: PaymeState.Performed }
  },

  async CancelTransaction(tx, p) {
    const { payment, meta } = await byTransaction(tx, p.id)
    if (meta.paymeState === PaymeState.CancelledBeforePerform || meta.paymeState === PaymeState.CancelledAfterPerform) {
      return { transaction: payment.id, cancel_time: meta.cancelTime, state: meta.paymeState }
    }
    if (meta.paymeState === PaymeState.Created) {
      const cancelled: PaymeMeta = { ...meta, paymeState: PaymeState.CancelledBeforePerform, cancelTime: Date.now(), reason: p.reason }
      await saveMeta(tx, payment.id, cancelled, payment.status === 'pending' ? 'failed' : undefined)
      return { transaction: payment.id, cancel_time: cancelled.cancelTime, state: cancelled.paymeState }
    }
    // Performed → refund.
    if (!(await reverseRefundedPayment(tx, payment, 'Payme'))) throw fault(PaymeErrorCode.CannotCancel)
    const cancelled: PaymeMeta = { ...meta, paymeState: PaymeState.CancelledAfterPerform, cancelTime: Date.now(), reason: p.reason }
    await saveMeta(tx, payment.id, cancelled, 'refunded')
    await audit({ actorId: null, action: 'payment.refunded', entityType: 'payment', entityId: payment.id, metadata: { provider: 'payme', reason: p.reason } }, tx)
    return { transaction: payment.id, cancel_time: cancelled.cancelTime, state: cancelled.paymeState }
  },

  async CheckTransaction(tx, p) {
    const { payment, meta } = await byTransaction(tx, p.id)
    return paymeTransactionView(payment.id, meta)
  },

  async GetStatement(tx, p) {
    const rows = await tx
      .select()
      .from(schema.payments)
      .where(
        and(
          eq(schema.payments.provider, 'payme'),
          sql`(${schema.payments.providerMeta}->>'paymeTime')::bigint between ${p.from} and ${p.to}`,
        ),
      )
      .orderBy(sql`(${schema.payments.providerMeta}->>'paymeTime')::bigint`)
    return {
      transactions: rows.flatMap((r) => {
        const meta = readPaymeMeta(r.providerMeta)
        if (!meta || !r.providerTxId) return []
        return [
          {
            id: r.providerTxId,
            time: meta.paymeTime,
            amount: somToTiyin(r.amount),
            account: { payment_id: r.id },
            ...paymeTransactionView(r.id, meta),
            receivers: null,
          },
        ]
      }),
    }
  },
}

const envelope = z.object({ id: z.union([z.string(), z.number(), z.null()]).optional(), method: z.string(), params: z.unknown() })

/** Handles one Payme Merchant API call. Always resolves to a JSON-RPC body (HTTP 200, per Payme spec). */
export async function handlePaymeRequest(authHeader: string | null, rawBody: string): Promise<object> {
  let body: unknown
  try {
    body = JSON.parse(rawBody)
  } catch {
    return rpcError(null, paymeError(PaymeErrorCode.ParseError))
  }
  const env_ = envelope.safeParse(body)
  const id: RpcId = env_.success ? (env_.data.id ?? null) : null
  const secret = env().PAYME_SECRET_KEY
  if (!secret || !checkPaymeAuth(authHeader, secret)) return rpcError(id, paymeError(PaymeErrorCode.InsufficientPrivilege))
  if (!env_.success) return rpcError(id, paymeError(PaymeErrorCode.InvalidRequest))
  const method = env_.data.method
  if (!(method in params)) return rpcError(id, paymeError(PaymeErrorCode.MethodNotFound, method))
  const m = method as Method
  const parsed = params[m].safeParse(env_.data.params)
  if (!parsed.success) return rpcError(id, paymeError(PaymeErrorCode.InvalidRequest))
  try {
    const handler = handlers[m] as (tx: Tx, p: unknown) => Promise<unknown>
    const result = await getDb().transaction((tx) => handler(tx, parsed.data))
    return result instanceof PaymeFault ? rpcError(id, result.error) : rpcResult(id, result)
  } catch (err) {
    if (err instanceof PaymeFault) return rpcError(id, err.error)
    console.error('[payme] internal error', m, err)
    return rpcError(id, paymeError(PaymeErrorCode.InternalError))
  }
}
