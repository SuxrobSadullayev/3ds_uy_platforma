// Automated valuation model (AVM): comparable-sales analysis + ridge regression cross-check.
// Pure functions only (no DB, no Next) so they can be unit tested.

export type Subject = {
  areaM2: number
  rooms: number
  floor?: number | null
  totalFloors?: number | null
  yearBuilt?: number | null
  lat?: number | null
  lng?: number | null
}

/** A sold or listed property of the same type used as a comparable; price is the total sale price. */
export type Comparable = Subject & { id: string; price: number }

export type AvmScope = 'district' | 'region' | 'national'

export type AvmNote =
  | 'scope_region'
  | 'scope_national'
  | 'outliers_removed'
  | 'ridge_blended'
  | 'ridge_rejected'
  | 'floor_adjusted'
  | 'age_adjusted'

export type AvmEstimate = {
  ok: true
  estimate: number
  low: number
  high: number
  pricePerM2: number
  /** 0–100 */
  confidence: number
  /** ± range as a fraction, e.g. 0.12 = ±12% */
  rangePercent: number
  comparables: string[]
  sampleSize: number
  scope: AvmScope
  notes: AvmNote[]
}

export type AvmResult = AvmEstimate | { ok: false; reason: 'not_enough_data'; sampleSize: number }

export const MIN_COMPARABLES = 3
export const MAX_COMPARABLES = 30
export const RIDGE_MIN_SAMPLE = 30

// ------------------------------------------------------------------ statistics helpers

/** Weighted quantile (q in [0,1]) using the cumulative-weight definition. Returns NaN for empty input. */
export function weightedQuantile(values: number[], weights: number[], q: number): number {
  const pairs = values
    .map((v, i) => ({ v, w: weights[i] ?? 0 }))
    .filter((p) => Number.isFinite(p.v) && p.w > 0)
    .sort((a, b) => a.v - b.v)
  if (pairs.length === 0) return Number.NaN
  const total = pairs.reduce((s, p) => s + p.w, 0)
  const target = q * total
  let acc = 0
  for (const p of pairs) {
    acc += p.w
    if (acc >= target - 1e-12) return p.v
  }
  return pairs[pairs.length - 1]!.v
}

export const weightedMedian = (values: number[], weights: number[]) => weightedQuantile(values, weights, 0.5)

/** Plain median. Returns NaN for empty input. */
export function median(values: number[]): number {
  return weightedMedian(values, values.map(() => 1))
}

function clamp(v: number, lo: number, hi: number): number {
  return Math.min(hi, Math.max(lo, v))
}

/** Great-circle distance in km. */
export function haversineKm(aLat: number, aLng: number, bLat: number, bLng: number): number {
  const rad = Math.PI / 180
  const dLat = (bLat - aLat) * rad
  const dLng = (bLng - aLng) * rad
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(aLat * rad) * Math.cos(bLat * rad) * Math.sin(dLng / 2) ** 2
  return 2 * 6371 * Math.asin(Math.sqrt(h))
}

// ------------------------------------------------------------------ hedonic adjustments

/** First floor −5%, top floor −3% (typical CIS market discounts); unknown → neutral. */
export function floorFactor(floor?: number | null, totalFloors?: number | null): number {
  if (floor == null) return 1
  if (floor <= 1) return 0.95
  if (totalFloors != null && totalFloors > 1 && floor >= totalFloors) return 0.97
  return 1
}

/** New buildings (≤5 years) +5%, then −0.5% per year, floored at −20%. Unknown → neutral. */
export function ageFactor(yearBuilt: number | null | undefined, currentYear: number): number {
  if (yearBuilt == null) return 1
  const age = Math.max(0, currentYear - yearBuilt)
  return clamp(1.05 - 0.005 * Math.max(0, age - 5), 0.8, 1.05)
}

/** Price per m² falls with size: elasticity −0.1 (a 2× larger flat costs ~7% less per m²). */
export function sizeFactor(areaM2: number): number {
  return Math.pow(Math.max(areaM2, 1), -0.1)
}

function hedonic(s: Subject, year: number): number {
  return floorFactor(s.floor, s.totalFloors) * ageFactor(s.yearBuilt, year) * sizeFactor(s.areaM2)
}

/** Gaussian similarity kernel over area, rooms, building year and distance (when both sides know them). */
export function similarity(subject: Subject, c: Subject): number {
  let d2 = (Math.log(subject.areaM2 / c.areaM2) / 0.25) ** 2 + ((subject.rooms - c.rooms) / 1.5) ** 2
  if (subject.yearBuilt != null && c.yearBuilt != null) d2 += ((subject.yearBuilt - c.yearBuilt) / 15) ** 2
  if (subject.floor != null && c.floor != null) d2 += ((subject.floor - c.floor) / 10) ** 2
  if (subject.lat != null && subject.lng != null && c.lat != null && c.lng != null) {
    d2 += (haversineKm(subject.lat, subject.lng, c.lat, c.lng) / 2) ** 2
  }
  return Math.exp(-d2 / 2)
}

// ------------------------------------------------------------------ ridge regression

/** Solves A x = b by Gaussian elimination with partial pivoting. Returns null when singular. */
export function solveLinear(a: number[][], b: number[]): number[] | null {
  const n = b.length
  const m = a.map((row, i) => [...row, b[i]!])
  for (let col = 0; col < n; col++) {
    let pivot = col
    for (let r = col + 1; r < n; r++) if (Math.abs(m[r]![col]!) > Math.abs(m[pivot]![col]!)) pivot = r
    if (Math.abs(m[pivot]![col]!) < 1e-12) return null
    ;[m[col], m[pivot]] = [m[pivot]!, m[col]!]
    for (let r = 0; r < n; r++) {
      if (r === col) continue
      const f = m[r]![col]! / m[col]![col]!
      for (let k = col; k <= n; k++) m[r]![k]! -= f * m[col]![k]!
    }
  }
  return m.map((row, i) => row[n]! / row[i]!)
}

export type RidgeModel = { predict: (x: number[]) => number }

/**
 * Ridge regression via normal equations: standardized features, unpenalized intercept,
 * β = (XᵀX + λI)⁻¹ Xᵀy. Returns null when the system cannot be solved.
 */
export function fitRidge(xs: number[][], ys: number[], lambda = 1): RidgeModel | null {
  const n = xs.length
  const p = xs[0]?.length ?? 0
  if (n === 0 || p === 0 || ys.length !== n) return null
  const mean = Array.from({ length: p }, (_, j) => xs.reduce((s, r) => s + r[j]!, 0) / n)
  const sd = Array.from({ length: p }, (_, j) => {
    const v = xs.reduce((s, r) => s + (r[j]! - mean[j]!) ** 2, 0) / n
    return v > 1e-12 ? Math.sqrt(v) : 1
  })
  const yMean = ys.reduce((s, y) => s + y, 0) / n
  const z = xs.map((r) => r.map((v, j) => (v - mean[j]!) / sd[j]!))
  const xtx = Array.from({ length: p }, (_, i) =>
    Array.from({ length: p }, (_, j) => z.reduce((s, r) => s + r[i]! * r[j]!, 0) + (i === j ? lambda : 0)),
  )
  const xty = Array.from({ length: p }, (_, i) => z.reduce((s, r, k) => s + r[i]! * (ys[k]! - yMean), 0))
  const beta = solveLinear(xtx, xty)
  if (!beta) return null
  return {
    predict: (x) => yMean + x.reduce((s, v, j) => s + ((v - mean[j]!) / sd[j]!) * beta[j]!, 0),
  }
}

function ridgeFeatures(s: Subject, year: number): number[] {
  const floor = s.floor ?? 2
  const total = s.totalFloors ?? Math.max(floor, 5)
  return [
    Math.log(s.areaM2),
    s.rooms,
    floor <= 1 ? 1 : 0,
    total > 1 && floor >= total ? 1 : 0,
    Math.max(0, year - (s.yearBuilt ?? year - 15)),
  ]
}

// ------------------------------------------------------------------ main estimator

export type EstimateOptions = {
  scope?: AvmScope
  currentYear?: number
  /** full district sample for the ridge cross-check (defaults to comparables) */
  regressionSample?: Comparable[]
}

/**
 * Comparable-sales valuation. Never fabricates: fewer than MIN_COMPARABLES usable comparables
 * (after outlier removal) yields { ok: false }.
 */
export function estimateValue(subject: Subject, candidates: Comparable[], opts: EstimateOptions = {}): AvmResult {
  const year = opts.currentYear ?? new Date().getFullYear()
  const scope = opts.scope ?? 'district'
  const valid = candidates.filter((c) => c.areaM2 > 0 && c.price > 0 && Number.isFinite(c.price))
  if (!(subject.areaM2 > 0) || valid.length < MIN_COMPARABLES) {
    return { ok: false, reason: 'not_enough_data', sampleSize: valid.length }
  }
  const notes: AvmNote[] = []
  if (scope === 'region') notes.push('scope_region')
  if (scope === 'national') notes.push('scope_national')
  if (subject.floor != null && floorFactor(subject.floor, subject.totalFloors) !== 1) notes.push('floor_adjusted')
  if (subject.yearBuilt != null) notes.push('age_adjusted')

  const subjectH = hedonic(subject, year)
  const scored = valid
    .map((c) => ({ c, w: similarity(subject, c), adj: (c.price / c.areaM2) * (subjectH / hedonic(c, year)) }))
    .sort((a, b) => b.w - a.w)
    .slice(0, MAX_COMPARABLES)
    // keep a tiny floor so very dissimilar comps still count a little instead of vanishing
    .map((s) => ({ ...s, w: Math.max(s.w, 1e-3) }))

  // Tukey fences on the adjusted price per m².
  const q1 = weightedQuantile(scored.map((s) => s.adj), scored.map((s) => s.w), 0.25)
  const q3 = weightedQuantile(scored.map((s) => s.adj), scored.map((s) => s.w), 0.75)
  const iqr = q3 - q1
  const kept = scored.filter((s) => s.adj >= q1 - 1.5 * iqr && s.adj <= q3 + 1.5 * iqr)
  if (kept.length < scored.length) notes.push('outliers_removed')
  if (kept.length < MIN_COMPARABLES) return { ok: false, reason: 'not_enough_data', sampleSize: kept.length }

  const vals = kept.map((s) => s.adj)
  const ws = kept.map((s) => s.w)
  let ppm2 = weightedMedian(vals, ws)

  // Ridge cross-check on the (larger) district sample, blended 60/40 when it agrees within ±35%.
  const sample = (opts.regressionSample ?? valid).filter((c) => c.areaM2 > 0 && c.price > 0)
  if (sample.length >= RIDGE_MIN_SAMPLE) {
    const model = fitRidge(
      sample.map((c) => ridgeFeatures(c, year)),
      sample.map((c) => Math.log(c.price / c.areaM2)),
    )
    const ridgePpm2 = model ? Math.exp(model.predict(ridgeFeatures(subject, year))) : Number.NaN
    if (Number.isFinite(ridgePpm2) && Math.abs(ridgePpm2 / ppm2 - 1) <= 0.35) {
      ppm2 = 0.6 * ppm2 + 0.4 * ridgePpm2
      notes.push('ridge_blended')
    } else {
      notes.push('ridge_rejected')
    }
  }

  // Confidence from effective sample size and dispersion of the kept comparables.
  const sumW = ws.reduce((s, w) => s + w, 0)
  const nEff = sumW ** 2 / ws.reduce((s, w) => s + w * w, 0)
  const med = weightedMedian(vals, ws)
  const dispersion = (weightedQuantile(vals, ws, 0.75) - weightedQuantile(vals, ws, 0.25)) / med
  const scopePenalty = scope === 'district' ? 1 : scope === 'region' ? 0.85 : 0.7
  const confidence = Math.round(
    clamp(100 * Math.sqrt(Math.min(1, nEff / 10)) * Math.max(0, 1 - dispersion / 0.6) * scopePenalty, 5, 95),
  )
  const rangePercent = clamp(0.04 + dispersion / 2 + 0.25 / Math.sqrt(nEff) + (1 - scopePenalty) / 2, 0.05, 0.4)

  const estimate = Math.round(ppm2 * subject.areaM2)
  return {
    ok: true,
    estimate,
    low: Math.round(estimate * (1 - rangePercent)),
    high: Math.round(estimate * (1 + rangePercent)),
    pricePerM2: Math.round(ppm2),
    confidence,
    rangePercent,
    comparables: kept.slice(0, 10).map((s) => s.c.id),
    sampleSize: kept.length,
    scope,
    notes,
  }
}

/** Percentage change, null when the base is not positive. */
export function percentChange(from: number, to: number): number | null {
  return from > 0 ? ((to - from) / from) * 100 : null
}
