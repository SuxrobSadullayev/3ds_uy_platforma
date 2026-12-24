import { describe, expect, it } from 'vitest'
import { LOCATIONS } from '../../scripts/seed-data/locations'
import { buildProperties } from '../../scripts/seed-data/properties'
import { createRng, jitterCoord, priceHistory, roundPrice } from '../../scripts/seed-data/random'

describe('seed PRNG', () => {
  it('is deterministic for a seed and differs across seeds', () => {
    const a = createRng(42)
    const b = createRng(42)
    const c = createRng(43)
    const sa = Array.from({ length: 5 }, () => a.next())
    expect(Array.from({ length: 5 }, () => b.next())).toEqual(sa)
    expect(Array.from({ length: 5 }, () => c.next())).not.toEqual(sa)
  })

  it('int() stays within inclusive bounds and hits both ends', () => {
    const r = createRng(1)
    const seen = new Set<number>()
    for (let i = 0; i < 2000; i++) {
      const v = r.int(3, 6)
      expect(v).toBeGreaterThanOrEqual(3)
      expect(v).toBeLessThanOrEqual(6)
      seen.add(v)
    }
    expect([...seen].sort()).toEqual([3, 4, 5, 6])
    expect(() => r.int(5, 4)).toThrow(RangeError)
    expect(() => r.pick([])).toThrow(RangeError)
  })
})

describe('price helpers', () => {
  it('roundPrice rounds to the step and never returns 0', () => {
    expect(roundPrice(1_234_567_890)).toBe(1_235_000_000)
    expect(roundPrice(7_349_999, 100_000)).toBe(7_300_000)
    expect(roundPrice(10)).toBe(1_000_000)
    expect(() => roundPrice(5, 0)).toThrow(RangeError)
  })

  it('priceHistory ends at the current price and trends upward', () => {
    const pts = priceHistory(1_000_000_000, 12, createRng(7))
    expect(pts).toHaveLength(12)
    expect(pts.at(-1)).toBe(1_000_000_000)
    expect(pts[0]).toBeLessThan(1_000_000_000)
    expect(pts[0]).toBeGreaterThan(800_000_000)
    expect(() => priceHistory(1, 0, createRng(1))).toThrow(RangeError)
  })

  it('jitterCoord stays near the center', () => {
    const { lat, lng } = jitterCoord(41.3, 69.28, 1.5, createRng(3))
    expect(Math.abs(lat - 41.3)).toBeLessThan(0.02)
    expect(Math.abs(lng - 69.28)).toBeLessThan(0.03)
  })
})

describe('demo properties', () => {
  const now = new Date('2026-12-24T00:00:00Z')
  const list = buildProperties(createRng(20260701), now)

  it('is reproducible', () => {
    expect(buildProperties(createRng(20260701), now)).toEqual(list)
  })

  it('has ~40 listings with realistic sale apartment prices per m²', () => {
    expect(list.length).toBeGreaterThanOrEqual(36)
    for (const p of list.filter((x) => x.type === 'apartment' && x.dealType === 'sale')) {
      const loc = Object.values(LOCATIONS).find((l) => l.district === p.district)
      expect(loc).toBeDefined()
      const perM2 = p.price / p.areaM2
      expect(perM2).toBeGreaterThanOrEqual(loc!.pricePerM2[0] * 0.97)
      expect(perM2).toBeLessThanOrEqual(loc!.pricePerM2[1] * 1.03)
    }
  })

  it('only enables R2O on sale listings and features only active ones', () => {
    for (const p of list) {
      if (p.r2oEnabled) expect(p.dealType).toBe('sale')
      if (p.featuredUntil) expect(p.status).toBe('active')
      if (p.status === 'pending') expect(p.publishedAt).toBeNull()
    }
    expect(list.some((p) => p.status === 'pending')).toBe(true)
    expect(list.filter((p) => p.type === 'state')).toHaveLength(4)
  })
})
