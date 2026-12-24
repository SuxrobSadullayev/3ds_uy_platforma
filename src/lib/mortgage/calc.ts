// Annuity mortgage math. Money is whole so'm; every monthly figure is rounded to whole so'm
// and the last instalment absorbs the rounding so the balance ends at exactly 0.

export type AmortizationRow = {
  month: number
  payment: number
  interest: number
  principal: number
  balance: number
}

function assertInputs(principal: number, annualRatePercent: number, termMonths: number): void {
  if (!Number.isFinite(principal) || principal < 0) throw new RangeError('principal must be >= 0')
  if (!Number.isFinite(annualRatePercent) || annualRatePercent < 0 || annualRatePercent > 100) throw new RangeError('rate must be 0..100')
  if (!Number.isInteger(termMonths) || termMonths < 1 || termMonths > 600) throw new RangeError('term must be an integer 1..600')
}

/** Fixed monthly annuity payment; 0% rate splits the principal evenly. */
export function monthlyPayment(principal: number, annualRatePercent: number, termMonths: number): number {
  assertInputs(principal, annualRatePercent, termMonths)
  if (principal === 0) return 0
  const r = annualRatePercent / 12 / 100
  if (r === 0) return Math.ceil(principal / termMonths)
  return Math.round((principal * r) / (1 - Math.pow(1 + r, -termMonths)))
}

export function amortizationSchedule(principal: number, annualRatePercent: number, termMonths: number): AmortizationRow[] {
  const payment = monthlyPayment(principal, annualRatePercent, termMonths)
  const r = annualRatePercent / 12 / 100
  const rows: AmortizationRow[] = []
  let balance = Math.round(principal)
  for (let month = 1; month <= termMonths && balance > 0; month++) {
    const interest = Math.round(balance * r)
    const last = month === termMonths || payment - interest >= balance
    const principalPart = last ? balance : payment - interest
    balance -= principalPart
    rows.push({ month, payment: principalPart + interest, interest, principal: principalPart, balance })
  }
  return rows
}

export function totalInterest(principal: number, annualRatePercent: number, termMonths: number): number {
  return amortizationSchedule(principal, annualRatePercent, termMonths).reduce((s, r) => s + r.interest, 0)
}

/** Debt-to-income ratio (0.35 = 35%); null when income is not positive. */
export function dti(monthly: number, monthlyIncome: number): number | null {
  return monthlyIncome > 0 ? monthly / monthlyIncome : null
}

/** Loan-to-value ratio (0.7 = 70%); null when price is not positive. */
export function ltv(loanAmount: number, propertyPrice: number): number | null {
  return propertyPrice > 0 ? loanAmount / propertyPrice : null
}

/** Aggregates a monthly schedule into years for compact display. */
export function yearlySummary(rows: AmortizationRow[]): { year: number; paid: number; interest: number; principal: number; balance: number }[] {
  const out: { year: number; paid: number; interest: number; principal: number; balance: number }[] = []
  for (const row of rows) {
    const year = Math.ceil(row.month / 12)
    let y = out[out.length - 1]
    if (!y || y.year !== year) {
      y = { year, paid: 0, interest: 0, principal: 0, balance: 0 }
      out.push(y)
    }
    y.paid += row.payment
    y.interest += row.interest
    y.principal += row.principal
    y.balance = row.balance
  }
  return out
}
