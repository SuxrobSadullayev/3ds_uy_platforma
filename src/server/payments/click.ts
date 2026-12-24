import 'server-only'
import { eq } from 'drizzle-orm'
import { z } from 'zod'
import { getDb, schema } from '@/lib/db'
import { env } from '@/lib/env'
import { markPaymentPaid } from '@/lib/services/payments'
import {
  ClickError,
  clickAmountMatches,
  clickPrepareId,
  clickResponse,
  parseClickRequest,
  verifyClickSign,
  type ClickErrorCode,
  type ClickRequest,
} from '@/lib/payments/click'

type Stage = 'prepare' | 'complete'

/** Handles Click SHOP API Prepare (action=0) and Complete (action=1) callbacks. */
export async function handleClickRequest(stage: Stage, form: URLSearchParams): Promise<object> {
  const r = parseClickRequest(form, stage === 'complete')
  const ids = { click_trans_id: form.get('click_trans_id') ?? '', merchant_trans_id: form.get('merchant_trans_id') ?? '' }
  if (!r) return clickResponse(ids, ClickError.BadRequest)
  const e = env()
  if (!e.CLICK_SECRET_KEY || !e.CLICK_SERVICE_ID) return clickResponse(r, ClickError.BadRequest)
  if (!verifyClickSign(r, e.CLICK_SECRET_KEY) || r.service_id !== e.CLICK_SERVICE_ID) return clickResponse(r, ClickError.SignFailed)
  if (r.action !== (stage === 'prepare' ? '0' : '1')) return clickResponse(r, ClickError.ActionNotFound)
  if (!z.uuid().safeParse(r.merchant_trans_id).success) return clickResponse(r, ClickError.NotFound)
  try {
    return stage === 'prepare' ? await prepare(r) : await complete(r)
  } catch (err) {
    console.error('[click] internal error', stage, err)
    return clickResponse(r, ClickError.UpdateFailed)
  }
}

function statusError(status: string): ClickErrorCode | null {
  if (status === 'paid') return ClickError.AlreadyPaid
  if (status === 'failed' || status === 'refunded') return ClickError.Cancelled
  return null
}

async function prepare(r: ClickRequest): Promise<object> {
  return getDb().transaction(async (tx) => {
    const [p] = await tx.select().from(schema.payments).where(eq(schema.payments.id, r.merchant_trans_id)).for('update').limit(1)
    if (!p || p.provider !== 'click') return clickResponse(r, ClickError.NotFound)
    if (!clickAmountMatches(r.amount, p.amount)) return clickResponse(r, ClickError.WrongAmount)
    const err = statusError(p.status)
    if (err !== null) return clickResponse(r, err)
    const prepareId = clickPrepareId(p.id)
    await tx
      .update(schema.payments)
      .set({ providerMeta: { clickTransId: r.click_trans_id, clickPaydocId: r.click_paydoc_id, clickPrepareId: prepareId, clickState: 'prepared', preparedAt: Date.now() } })
      .where(eq(schema.payments.id, p.id))
    return clickResponse(r, ClickError.Success, { merchant_prepare_id: prepareId })
  })
}

async function complete(r: ClickRequest): Promise<object> {
  return getDb().transaction(async (tx) => {
    const [p] = await tx.select().from(schema.payments).where(eq(schema.payments.id, r.merchant_trans_id)).for('update').limit(1)
    if (!p || p.provider !== 'click') return clickResponse(r, ClickError.NotFound)
    const prepareId = clickPrepareId(p.id)
    if (String(prepareId) !== r.merchant_prepare_id || p.providerMeta?.clickTransId !== r.click_trans_id) {
      return clickResponse(r, ClickError.TransactionNotFound)
    }
    if (!clickAmountMatches(r.amount, p.amount)) return clickResponse(r, ClickError.WrongAmount)
    const err = statusError(p.status)
    if (err !== null) return clickResponse(r, err, { merchant_confirm_id: prepareId })
    // Click reports a failed payment with a negative error: void ours.
    if (Number(r.error) < 0) {
      await tx
        .update(schema.payments)
        .set({ status: 'failed', providerMeta: { ...p.providerMeta, clickState: 'cancelled', clickError: Number(r.error) } })
        .where(eq(schema.payments.id, p.id))
      return clickResponse(r, ClickError.Cancelled)
    }
    await markPaymentPaid(p.id, r.click_trans_id, tx)
    await tx
      .update(schema.payments)
      .set({ providerMeta: { ...p.providerMeta, clickState: 'completed', completedAt: Date.now() } })
      .where(eq(schema.payments.id, p.id))
    return clickResponse(r, ClickError.Success, { merchant_confirm_id: prepareId })
  })
}
