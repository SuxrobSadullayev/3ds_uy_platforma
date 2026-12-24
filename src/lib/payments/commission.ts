/** Commission split of a sale (TZ 8: 1–3% from the seller). All values in whole so'm. */
export type CommissionBreakdown = {
  amount: number
  commissionPercent: number
  commissionAmount: number
  realtorCommissionPercent: number
  realtorCommissionAmount: number
  sellerPayout: number
}

function pct(amount: number, percent: number): number {
  return Math.round((amount * percent) / 100)
}

export function computeCommission(amount: number, commissionPercent: number, realtorCommissionPercent: number | null): CommissionBreakdown {
  if (!Number.isSafeInteger(amount) || amount <= 0) throw new RangeError('amount must be a positive integer')
  if (!(commissionPercent >= 0 && commissionPercent <= 100)) throw new RangeError('commissionPercent out of range')
  const realtorPct = realtorCommissionPercent ?? 0
  if (!(realtorPct >= 0 && realtorPct + commissionPercent <= 100)) throw new RangeError('realtorCommissionPercent out of range')
  const commissionAmount = pct(amount, commissionPercent)
  const realtorCommissionAmount = pct(amount, realtorPct)
  return {
    amount,
    commissionPercent,
    commissionAmount,
    realtorCommissionPercent: realtorPct,
    realtorCommissionAmount,
    sellerPayout: amount - commissionAmount - realtorCommissionAmount,
  }
}
