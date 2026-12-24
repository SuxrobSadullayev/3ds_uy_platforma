// Mortgage application rules shared by the public form and the server action.

export type MortgageStatus = 'submitted' | 'reviewing' | 'pre_approved' | 'approved' | 'rejected' | 'withdrawn'

export const MORTGAGE_STATUSES: readonly MortgageStatus[] = ['submitted', 'reviewing', 'pre_approved', 'approved', 'rejected', 'withdrawn']

/** Applications in these statuses block a duplicate application for the same product/property. */
export const ACTIVE_MORTGAGE_STATUSES: readonly MortgageStatus[] = ['submitted', 'reviewing', 'pre_approved', 'approved']

/** Statuses the applicant may withdraw from. */
export const WITHDRAWABLE_STATUSES: readonly MortgageStatus[] = ['submitted', 'reviewing', 'pre_approved']

const BANK_TRANSITIONS: Record<MortgageStatus, readonly MortgageStatus[]> = {
  submitted: ['reviewing', 'rejected'],
  reviewing: ['pre_approved', 'approved', 'rejected'],
  pre_approved: ['approved', 'rejected'],
  approved: [],
  rejected: [],
  withdrawn: [],
}

export function bankNextStatuses(from: MortgageStatus): readonly MortgageStatus[] {
  return BANK_TRANSITIONS[from]
}

export function canBankMove(from: MortgageStatus, to: MortgageStatus): boolean {
  return BANK_TRANSITIONS[from].includes(to)
}

export const MIN_TERM_MONTHS = 6

export type ProductLimits = { maxTermMonths: number; minDownPaymentPercent: number; maxAmount: number }

export type ApplicationError = 'price' | 'downPaymentMin' | 'downPaymentMax' | 'termMax' | 'termMin' | 'amountMax' | 'income'

/** Minimum down payment in so'm for a price (rounded up so the percentage is always met). */
export function minDownPayment(price: number, minDownPaymentPercent: number): number {
  return Math.ceil((price * minDownPaymentPercent) / 100)
}

/** Returns the first rule the application breaks, or null when it is acceptable. */
export function checkApplication(
  p: ProductLimits,
  a: { propertyPrice: number; downPayment: number; termMonths: number; monthlyIncome: number },
): ApplicationError | null {
  if (!Number.isInteger(a.propertyPrice) || a.propertyPrice <= 0) return 'price'
  if (a.downPayment < minDownPayment(a.propertyPrice, p.minDownPaymentPercent)) return 'downPaymentMin'
  if (a.downPayment >= a.propertyPrice) return 'downPaymentMax'
  if (a.termMonths < MIN_TERM_MONTHS) return 'termMin'
  if (a.termMonths > p.maxTermMonths) return 'termMax'
  if (a.propertyPrice - a.downPayment > p.maxAmount) return 'amountMax'
  if (a.monthlyIncome <= 0) return 'income'
  return null
}
