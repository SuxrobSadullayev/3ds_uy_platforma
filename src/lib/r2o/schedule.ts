// Rent-to-Own schedule: each monthly payment credits equityPercent of itself towards the
// locked purchase price. Dates are ISO calendar dates (YYYY-MM-DD), no time zone involved.

export type R2oScheduleRow = {
  seq: number
  dueDate: string
  amount: number
  equityCredit: number
  cumulativeEquity: number
  remainingBuyout: number
}

export type R2oSchedule = { rows: R2oScheduleRow[]; totalEquity: number; finalBuyoutPrice: number }

export const R2O_MAX_TERM_MONTHS = 120
/** cap including extensions */
export const R2O_MAX_TOTAL_MONTHS = 240
export const R2O_DEFAULT_MIN_MONTHS = 6
export const R2O_DEFAULT_EQUITY_PERCENT = 30

const ISO_DATE = /^(\d{4})-(\d{2})-(\d{2})$/

function parseIso(date: string): { y: number; m: number; d: number } {
  const match = ISO_DATE.exec(date)
  if (!match) throw new RangeError(`invalid date: ${date}`)
  const y = Number(match[1])
  const m = Number(match[2])
  const d = Number(match[3])
  const check = new Date(Date.UTC(y, m - 1, d))
  if (check.getUTCFullYear() !== y || check.getUTCMonth() !== m - 1 || check.getUTCDate() !== d) throw new RangeError(`invalid date: ${date}`)
  return { y, m, d }
}

/** Same day-of-month `months` later, clamped to the month's last day (Jan 31 + 1 → Feb 28/29). */
export function addMonthsClamped(date: string, months: number): string {
  const { y, m, d } = parseIso(date)
  const total = y * 12 + (m - 1) + months
  const ty = Math.floor(total / 12)
  const tm = total - ty * 12
  const lastDay = new Date(Date.UTC(ty, tm + 1, 0)).getUTCDate()
  const day = Math.min(d, lastDay)
  return `${String(ty).padStart(4, '0')}-${String(tm + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`
}

/** Equity credited by one monthly payment, whole so'm. */
export function equityPerPayment(monthlyPayment: number, equityPercent: number): number {
  return Math.floor((monthlyPayment * equityPercent) / 100)
}

/** Buyout price after `paidCount` payments: locked price minus credited equity, never below 0. */
export function buyoutAfter(lockedPrice: number, monthlyPayment: number, equityPercent: number, paidCount: number): number {
  return Math.max(0, lockedPrice - equityPerPayment(monthlyPayment, equityPercent) * paidCount)
}

/**
 * Full schedule. Instalment `seq` (1-based) is due on startDate + (seq − 1) months, so the first
 * payment is due on the start date and every later one on the same day of the month.
 */
export function buildR2oSchedule(input: {
  lockedPrice: number
  monthlyPayment: number
  equityPercent: number
  termMonths: number
  startDate: string
}): R2oSchedule {
  const { lockedPrice, monthlyPayment, equityPercent, termMonths, startDate } = input
  if (!Number.isInteger(lockedPrice) || lockedPrice < 0) throw new RangeError('lockedPrice must be a non-negative integer')
  if (!Number.isInteger(monthlyPayment) || monthlyPayment <= 0) throw new RangeError('monthlyPayment must be a positive integer')
  if (!Number.isInteger(equityPercent) || equityPercent < 0 || equityPercent > 100) throw new RangeError('equityPercent must be 0..100')
  if (!Number.isInteger(termMonths) || termMonths < 1 || termMonths > R2O_MAX_TOTAL_MONTHS) throw new RangeError('termMonths out of range')
  parseIso(startDate)
  const credit = equityPerPayment(monthlyPayment, equityPercent)
  const rows: R2oScheduleRow[] = []
  let cumulative = 0
  for (let seq = 1; seq <= termMonths; seq++) {
    const equityCredit = Math.min(credit, lockedPrice - cumulative)
    cumulative += equityCredit
    rows.push({
      seq,
      dueDate: addMonthsClamped(startDate, seq - 1),
      amount: monthlyPayment,
      equityCredit,
      cumulativeEquity: cumulative,
      remainingBuyout: lockedPrice - cumulative,
    })
  }
  return { rows, totalEquity: cumulative, finalBuyoutPrice: lockedPrice - cumulative }
}
