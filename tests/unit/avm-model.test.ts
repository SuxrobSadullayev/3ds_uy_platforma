import { describe, expect, it } from 'vitest'
import { ageFactor, type Comparable, estimateValue, fitRidge, floorFactor, median, weightedMedian, weightedQuantile } from '@/lib/avm/model'

const YEAR = 2026

function comps(n: number, ppm2: number, opts: { jitter?: number; start?: number } = {}): Comparable[] {
  return Array.from({ length: n }, (_, i) => {
    const area = 50 + ((i * 7) % 40)
    const j = opts.jitter ? 1 + opts.jitter * (((i * 37) % 11) / 10 - 0.5) : 1
    return { id: `c${(opts.start ?? 0) + i}`, areaM2: area, rooms: 2 + (i % 2), floor: 3 + (i % 5), totalFloors: 9, yearBuilt: 2015, price: Math.round(area * ppm2 * j) }
  })
}

describe('statistics', () => {
  it('weighted median and quantiles', () => {
    expect(median([5, 1, 3])).toBe(3)
    expect(weightedMedian([1, 2, 100], [1, 1, 10])).toBe(100)
    expect(weightedQuantile([1, 2, 3, 4], [1, 1, 1, 1], 0.25)).toBe(1)
    expect(Number.isNaN(median([]))).toBe(true)
  })
  it('adjustment factors', () => {
    expect(floorFactor(1, 9)).toBe(0.95)
    expect(floorFactor(9, 9)).toBe(0.97)
    expect(floorFactor(4, 9)).toBe(1)
    expect(floorFactor(null, 9)).toBe(1)
    expect(ageFactor(2024, YEAR)).toBe(1.05)
    expect(ageFactor(1960, YEAR)).toBe(0.8)
    expect(ageFactor(null, YEAR)).toBe(1)
  })
})

describe('ridge regression', () => {
  it('recovers a linear relationship', () => {
    const xs = Array.from({ length: 50 }, (_, i) => [i, (i * 3) % 7])
    const ys = xs.map(([a, b]) => 2 * a! - 3 * b! + 10)
    const m = fitRidge(xs, ys, 1e-6)
    expect(m).not.toBeNull()
    expect(m!.predict([20, 4])).toBeCloseTo(2 * 20 - 12 + 10, 1)
  })
  it('handles constant features without crashing', () => {
    const m = fitRidge([[1, 5], [2, 5], [3, 5]], [1, 2, 3], 0.1)
    expect(Number.isFinite(m!.predict([2, 5]))).toBe(true)
  })
})

describe('estimateValue', () => {
  const subject = { areaM2: 70, rooms: 2, floor: 4, totalFloors: 9, yearBuilt: 2015 }

  it('refuses with fewer than 3 comparables', () => {
    const r = estimateValue(subject, comps(2, 10_000_000), { currentYear: YEAR })
    expect(r).toEqual({ ok: false, reason: 'not_enough_data', sampleSize: 2 })
  })

  it('estimates close to the market price per m² for a uniform market', () => {
    const r = estimateValue(subject, comps(12, 10_000_000), { currentYear: YEAR })
    if (!r.ok) throw new Error('expected estimate')
    // size elasticity moves it a little, but within ±5%
    expect(r.pricePerM2 / 10_000_000).toBeGreaterThan(0.95)
    expect(r.pricePerM2 / 10_000_000).toBeLessThan(1.05)
    expect(r.low).toBeLessThan(r.estimate)
    expect(r.high).toBeGreaterThan(r.estimate)
    expect(r.confidence).toBeGreaterThan(60)
    expect(r.comparables.length).toBeGreaterThan(0)
  })

  it('removes outliers and lowers confidence for noisy data', () => {
    const data = [...comps(10, 10_000_000, { jitter: 0.4 }), { id: 'x', areaM2: 70, rooms: 2, price: 70 * 90_000_000 }]
    const r = estimateValue(subject, data, { currentYear: YEAR })
    if (!r.ok) throw new Error('expected estimate')
    expect(r.notes).toContain('outliers_removed')
    expect(r.comparables).not.toContain('x')
    const clean = estimateValue(subject, comps(10, 10_000_000), { currentYear: YEAR })
    if (!clean.ok) throw new Error('expected estimate')
    expect(r.confidence).toBeLessThan(clean.confidence)
    expect(r.rangePercent).toBeGreaterThan(clean.rangePercent)
  })

  it('applies a first-floor discount', () => {
    const mid = estimateValue(subject, comps(12, 10_000_000), { currentYear: YEAR })
    const first = estimateValue({ ...subject, floor: 1 }, comps(12, 10_000_000), { currentYear: YEAR })
    if (!mid.ok || !first.ok) throw new Error('expected estimate')
    expect(first.estimate / mid.estimate).toBeCloseTo(0.95, 2)
  })

  it('blends ridge regression with a large sample and penalizes wider scope', () => {
    const big = comps(40, 12_000_000, { jitter: 0.1 })
    const r = estimateValue(subject, big, { currentYear: YEAR, regressionSample: big })
    const wide = estimateValue(subject, big, { currentYear: YEAR, regressionSample: big, scope: 'national' })
    if (!r.ok || !wide.ok) throw new Error('expected estimate')
    expect(r.notes).toContain('ridge_blended')
    expect(Math.abs(r.pricePerM2 / 12_000_000 - 1)).toBeLessThan(0.1)
    expect(wide.confidence).toBeLessThan(r.confidence)
    expect(wide.notes).toContain('scope_national')
  })
})
