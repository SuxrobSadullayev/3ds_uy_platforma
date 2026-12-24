import 'server-only'
import { and, eq, inArray, ne } from 'drizzle-orm'
import { schema, type Tx } from '@/lib/db'
import { audit } from '@/lib/audit'
import { notify } from '@/lib/services/notify'
import { generateDocument, loadDocParty, toDocProperty, type DocumentRow } from '@/server/documents/service'
import { OPEN_DEAL_STATUSES, RESERVING_DEAL_STATUSES } from './state'

type Deal = typeof schema.deals.$inferSelect
type Payment = typeof schema.payments.$inferSelect

export function dealNumber(dealId: string): string {
  return `B-${dealId.slice(0, 8).toUpperCase()}`
}

const PROVIDER_LABEL: Record<Payment['provider'], string> = { payme: 'Payme', click: 'Click', uzum: 'Uzum Pay', manual: "Test to'lov" }

async function superAdminIds(tx: Tx): Promise<string[]> {
  const rows = await tx
    .select({ id: schema.users.id })
    .from(schema.users)
    .where(and(eq(schema.users.role, 'super_admin'), eq(schema.users.status, 'active')))
  return rows.map((r) => r.id)
}

/**
 * Money that reached us but must go back (cancelled deal, double payment, gateway refund we cannot undo automatically).
 * The actual refund is done by an admin in the provider's merchant cabinet.
 */
export async function flagRefundForAdmin(tx: Tx, payment: Payment, reason: string, actorId: string | null): Promise<void> {
  await audit(
    {
      actorId,
      action: 'payment.refund_required',
      entityType: 'payment',
      entityId: payment.id,
      metadata: { reason, purpose: payment.purpose, referenceId: payment.referenceId, amount: payment.amount, provider: payment.provider, providerTxId: payment.providerTxId },
    },
    tx,
  )
  await notify(
    await superAdminIds(tx),
    {
      kind: 'payment',
      title: "Qo'lda qaytarish kerak",
      body: `${payment.amount} so'm (${PROVIDER_LABEL[payment.provider]}, ${payment.id}) to'lovchiga qaytarilishi kerak: ${reason}`,
      link: payment.purpose === 'deal_escrow' ? `/bitimlar/${payment.referenceId}` : undefined,
    },
    tx,
  )
}

async function dealProperty(tx: Tx, propertyId: string) {
  const [p] = await tx.select().from(schema.properties).where(eq(schema.properties.id, propertyId)).limit(1)
  if (!p) throw new Error(`Property ${propertyId} not found`)
  return p
}

/** Called from payment fulfillment once the escrow is in: contract to sign + receipt for the buyer. */
export async function onDealEscrowFunded(tx: Tx, deal: Deal, payment: Payment): Promise<void> {
  const property = await dealProperty(tx, deal.propertyId)
  const [seller, buyer] = await Promise.all([loadDocParty(tx, deal.sellerId), loadDocParty(tx, deal.buyerId)])
  const number = dealNumber(deal.id)
  const [existing] = await tx
    .select({ id: schema.documents.id })
    .from(schema.documents)
    .where(and(eq(schema.documents.referenceId, deal.id), eq(schema.documents.kind, 'sale_contract')))
    .limit(1)
  if (!existing) {
    await generateDocument(tx, {
      kind: 'sale_contract',
      referenceId: deal.id,
      data: {
        number,
        date: new Date(),
        seller,
        buyer,
        property: toDocProperty(property),
        amount: deal.amount,
        commissionPercent: deal.commissionPercent,
        commissionAmount: deal.commissionAmount,
        realtorCommissionAmount: deal.realtorCommissionAmount,
      },
    })
  }
  await generateDocument(tx, {
    kind: 'receipt',
    referenceId: deal.id,
    data: {
      number: `${number}-K${payment.id.slice(0, 4).toUpperCase()}`,
      date: new Date(),
      payer: buyer,
      purpose: `Bitim ${number} bo'yicha escrow to'lovi (${property.title})`,
      amount: payment.amount,
      paymentId: payment.id,
      provider: PROVIDER_LABEL[payment.provider],
      providerTxId: payment.providerTxId,
      paidAt: payment.paidAt ?? new Date(),
    },
  })
  await notify([deal.buyerId], { kind: 'deal', title: "Escrow to'lovi qabul qilindi", body: 'Shartnoma tayyor. Uni imzolang.', link: `/bitimlar/${deal.id}` }, tx)
  await audit({ actorId: payment.userId, action: 'deal.escrow_funded', entityType: 'deal', entityId: deal.id, metadata: { paymentId: payment.id } }, tx)
}

/**
 * Records a party's signature on the deal's sale contract; moves the deal to `signed` once both parties signed.
 * Must run in the signature's transaction.
 */
export async function onDealDocumentSigned(tx: Tx, doc: DocumentRow, userId: string): Promise<void> {
  if (doc.kind !== 'sale_contract') return
  const [deal] = await tx.select().from(schema.deals).where(eq(schema.deals.id, doc.referenceId)).for('update').limit(1)
  if (!deal) return
  const now = new Date()
  const buyerSignedAt = deal.buyerId === userId ? (deal.buyerSignedAt ?? now) : deal.buyerSignedAt
  const sellerSignedAt = deal.sellerId === userId ? (deal.sellerSignedAt ?? now) : deal.sellerSignedAt
  const bothSigned = buyerSignedAt !== null && sellerSignedAt !== null
  await tx
    .update(schema.deals)
    .set({ buyerSignedAt, sellerSignedAt, ...(bothSigned ? { status: 'signed' as const } : {}) })
    .where(eq(schema.deals.id, deal.id))
  const other = userId === deal.buyerId ? deal.sellerId : deal.buyerId
  if (bothSigned) {
    await notify(
      [deal.buyerId, deal.sellerId, ...(deal.realtorId ? [deal.realtorId] : [])],
      { kind: 'deal', title: 'Shartnoma imzolandi', body: "Ikkala tomon shartnomani imzoladi. Sotuvchi mulkni topshirgach bitim yakunlanadi.", link: `/bitimlar/${deal.id}`, channels: ['sms', 'email'] },
      tx,
    )
    await audit({ actorId: userId, action: 'deal.signed', entityType: 'deal', entityId: deal.id }, tx)
  } else {
    await notify([other], { kind: 'deal', title: 'Shartnoma imzolandi', body: "Ikkinchi tomon shartnomani imzoladi. Endi sizning navbatingiz.", link: `/bitimlar/${deal.id}` }, tx)
  }
}

/**
 * Cancels a deal inside `tx`: pending escrow payments are voided, a paid escrow is marked refunded and
 * flagged for a manual refund by an admin. Caller must hold the deal row lock.
 */
export async function cancelDealTx(tx: Tx, deal: Deal, actorId: string | null, reason: string): Promise<{ refundRequired: boolean }> {
  await tx.update(schema.deals).set({ status: 'cancelled' }).where(eq(schema.deals.id, deal.id))
  const payments = await tx
    .select()
    .from(schema.payments)
    .where(and(eq(schema.payments.purpose, 'deal_escrow'), eq(schema.payments.referenceId, deal.id), inArray(schema.payments.status, ['pending', 'paid'])))
    .for('update')
  let refundRequired = false
  for (const p of payments) {
    if (p.status === 'pending') {
      await tx.update(schema.payments).set({ status: 'failed' }).where(eq(schema.payments.id, p.id))
    } else {
      refundRequired = true
      await tx.update(schema.payments).set({ status: 'refunded' }).where(eq(schema.payments.id, p.id))
      await flagRefundForAdmin(tx, p, `bitim ${dealNumber(deal.id)} bekor qilindi`, actorId)
    }
  }
  await audit({ actorId, action: 'deal.cancel', entityType: 'deal', entityId: deal.id, metadata: { reason, refundRequired } }, tx)
  await notify(
    [deal.buyerId, deal.sellerId, ...(deal.realtorId ? [deal.realtorId] : [])].filter((id) => id !== actorId),
    {
      kind: 'deal',
      title: 'Bitim bekor qilindi',
      body: refundRequired ? `${reason}. Escrow mablag'i administrator tomonidan xaridorga qaytariladi.` : reason,
      link: `/bitimlar/${deal.id}`,
      channels: ['sms', 'email'],
    },
    tx,
  )
  return { refundRequired }
}

/** Live Rent-to-Own agreements keep the property reserved for the tenant. */
const LIVE_R2O = ['active', 'extended'] as const

/**
 * Why a property cannot take a new buyer commitment (escrow, signature, handover, R2O), or null.
 * Locks the property row, so callers in one transaction see a stable answer.
 * `exceptDealId` is the deal asking, which must not block itself.
 */
export async function propertyBlocker(tx: Tx, propertyId: string, exceptDealId?: string): Promise<string | null> {
  const [property] = await tx
    .select({ status: schema.properties.status })
    .from(schema.properties)
    .where(eq(schema.properties.id, propertyId))
    .for('update')
    .limit(1)
  if (!property || property.status !== 'active') return 'Mulk endi sotuvda emas'
  const [deal] = await tx
    .select({ id: schema.deals.id })
    .from(schema.deals)
    .where(
      and(
        eq(schema.deals.propertyId, propertyId),
        inArray(schema.deals.status, [...RESERVING_DEAL_STATUSES]),
        exceptDealId ? ne(schema.deals.id, exceptDealId) : undefined,
      ),
    )
    .limit(1)
  if (deal) return 'Bu mulk boshqa xaridor bilan bitim jarayonida'
  const [r2o] = await tx
    .select({ id: schema.r2oAgreements.id })
    .from(schema.r2oAgreements)
    .where(and(eq(schema.r2oAgreements.propertyId, propertyId), inArray(schema.r2oAgreements.status, [...LIVE_R2O])))
    .limit(1)
  if (r2o) return "Bu mulk Rent-to-Own shartnomasi bo'yicha band"
  return null
}

/** Other open deals on a property that has just been sold are cancelled (with refunds flagged). */
export async function cancelCompetingDeals(tx: Tx, propertyId: string, keepDealId?: string): Promise<void> {
  const others = await tx
    .select()
    .from(schema.deals)
    .where(
      and(
        eq(schema.deals.propertyId, propertyId),
        keepDealId ? ne(schema.deals.id, keepDealId) : undefined,
        inArray(schema.deals.status, [...OPEN_DEAL_STATUSES]),
      ),
    )
    .for('update')
  for (const d of others) await cancelDealTx(tx, d, null, 'Mulk boshqa xaridorga sotildi')
}

/** Acceptance act generated when the seller confirms the handover. */
export async function generateDealAct(tx: Tx, deal: Deal): Promise<void> {
  const property = await dealProperty(tx, deal.propertyId)
  const [transferor, receiver] = await Promise.all([loadDocParty(tx, deal.sellerId), loadDocParty(tx, deal.buyerId)])
  await generateDocument(tx, {
    kind: 'act',
    referenceId: deal.id,
    data: { number: `${dealNumber(deal.id)}-A`, date: new Date(), transferor, receiver, property: toDocProperty(property), contractNumber: dealNumber(deal.id), amount: deal.amount },
  })
}
