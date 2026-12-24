// Rental investment ROI calculator. Pure functions — unit tested in tests/unit/investor-roi.test.ts.

export type RoiInput = {
  purchasePrice: number
  closingCosts: number
  renovation: number
  monthlyRent: number
  /** percent of the year the unit is empty, 0–100 */
  vacancyPercent: number
  /** yearly operating costs (maintenance, tax, management, utilities paid by owner) */
  annualOperatingCosts: number
  holdingYears: number
  /** expected yearly price growth, percent */
  appreciationPercent: number
  /** selling costs at exit, percent of sale price */
  sellingCostPercent: number
  mortgage: { downPaymentPercent: number; annualRatePercent: number; termYears: number } | null
}

export type RoiYear = {
  year: number
  rentIncome: number
  operatingCosts: number
  debtService: number
  cashFlow: number
  propertyValue: number
  loanBalance: number
  /** cumulative cash position incl. the initial outlay (negative until payback) */
  cumulative: number
}

export type RoiResult = {
  initialInvestment: number
  loanAmount: number
  monthlyMortgagePayment: number
  annualNoi: number
  /** NOI / total cost, percent */
  capRate: number
  /** first-year cash flow / cash invested, percent */
  cashOnCash: number
  saleValue: number
  netSaleProceeds: number
  totalProfit: number
  /** total profit / cash invested, percent */
  totalRoi: number
  /** annual IRR, percent; null when it does not exist */
  irr: number | null
  /** years until cumulative cash flow (without sale) turns positive; null if never within the period */
  paybackYears: number | null
  years: RoiYear[]
}

/** Annuity payment for a loan. Zero rate → straight division. */
export function annuityPayment(principal: number, annualRatePercent: number, months: number): number {
  if (principal <= 0 || months <= 0) return 0
  const r = annualRatePercent / 100 / 12
  if (r === 0) return principal / months
  return (principal * r) / (1 - Math.pow(1 + r, -months))
}

/** Outstanding balance after `paid` monthly payments. */
export function loanBalance(principal: number, annualRatePercent: number, months: number, paid: number): number {
  if (principal <= 0) return 0
  if (paid >= months) return 0
  const r = annualRatePercent / 100 / 12
  if (r === 0) return principal * (1 - paid / months)
  const pmt = annuityPayment(principal, annualRatePercent, months)
  return principal * Math.pow(1 + r, paid) - (pmt * (Math.pow(1 + r, paid) - 1)) / r
}

export function npv(rate: number, cashFlows: number[]): number {
  return cashFlows.reduce((s, cf, t) => s + cf / Math.pow(1 + rate, t), 0)
}

/**
 * Internal rate of return of periodic cash flows (index 0 = today).
 * Newton–Raphson from 10%, falling back to bisection on [-0.99, 10]. Null when no sign change exists.
 */
export function irr(cashFlows: number[]): number | null {
  if (!cashFlows.some((c) => c < 0) || !cashFlows.some((c) => c > 0)) return null
  let rate = 0.1
  for (let i = 0; i < 50; i++) {
    const f = npv(rate, cashFlows)
    const df = cashFlows.reduce((s, cf, t) => s - (t * cf) / Math.pow(1 + rate, t + 1), 0)
    if (!Number.isFinite(f) || !Number.isFinite(df) || Math.abs(df) < 1e-12) break
    const next = rate - f / df
    if (!Number.isFinite(next) || next <= -0.999) break
    if (Math.abs(next - rate) < 1e-10) return next
    rate = next
  }
  let lo = -0.99
  let hi = 10
  let fLo = npv(lo, cashFlows)
  if (fLo * npv(hi, cashFlows) > 0) return null
  for (let i = 0; i < 200; i++) {
    const mid = (lo + hi) / 2
    const fMid = npv(mid, cashFlows)
    if (Math.abs(fMid) < 1e-7 || hi - lo < 1e-10) return mid
    if (fLo * fMid < 0) hi = mid
    else {
      lo = mid
      fLo = fMid
    }
  }
  return (lo + hi) / 2
}

export function calculateRoi(input: RoiInput): RoiResult {
  const years = Math.max(1, Math.round(input.holdingYears))
  const totalCost = input.purchasePrice + input.closingCosts + input.renovation
  const loanAmount = input.mortgage ? input.purchasePrice * (1 - input.mortgage.downPaymentPercent / 100) : 0
  const termMonths = input.mortgage ? Math.round(input.mortgage.termYears * 12) : 0
  const rate = input.mortgage?.annualRatePercent ?? 0
  const monthlyPayment = annuityPayment(loanAmount, rate, termMonths)
  const initialInvestment = totalCost - loanAmount

  const annualRent = input.monthlyRent * 12 * (1 - input.vacancyPercent / 100)
  const annualNoi = annualRent - input.annualOperatingCosts
  const growth = 1 + input.appreciationPercent / 100

  const rows: RoiYear[] = []
  const flows = [-initialInvestment]
  let cumulative = -initialInvestment
  let paybackYears: number | null = null
  for (let y = 1; y <= years; y++) {
    const monthsPaid = Math.min(y * 12, termMonths)
    const debtService = monthlyPayment * (Math.min(y * 12, termMonths) - Math.min((y - 1) * 12, termMonths))
    const cashFlow = annualNoi - debtService
    const prev = cumulative
    cumulative += cashFlow
    if (paybackYears === null && prev < 0 && cumulative >= 0 && cashFlow > 0) paybackYears = y - 1 + -prev / cashFlow
    rows.push({
      year: y,
      rentIncome: annualRent,
      operatingCosts: input.annualOperatingCosts,
      debtService,
      cashFlow,
      propertyValue: input.purchasePrice * Math.pow(growth, y),
      loanBalance: loanBalance(loanAmount, rate, termMonths, monthsPaid),
      cumulative,
    })
    flows.push(cashFlow)
  }
  if (initialInvestment <= 0) paybackYears = 0

  const last = rows[rows.length - 1]!
  const saleValue = last.propertyValue
  const netSaleProceeds = saleValue * (1 - input.sellingCostPercent / 100) - last.loanBalance
  flows[flows.length - 1]! += netSaleProceeds
  const totalProfit = flows.reduce((s, f) => s + f, 0)
  const irrValue = irr(flows)

  return {
    initialInvestment,
    loanAmount,
    monthlyMortgagePayment: monthlyPayment,
    annualNoi,
    capRate: totalCost > 0 ? (annualNoi / totalCost) * 100 : 0,
    cashOnCash: initialInvestment > 0 ? ((rows[0]?.cashFlow ?? 0) / initialInvestment) * 100 : 0,
    saleValue,
    netSaleProceeds,
    totalProfit,
    totalRoi: initialInvestment > 0 ? (totalProfit / initialInvestment) * 100 : 0,
    irr: irrValue === null ? null : irrValue * 100,
    paybackYears,
    years: rows,
  }
}
