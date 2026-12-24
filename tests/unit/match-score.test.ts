import { describe, expect, it } from 'vitest'
import {
  band,
  buildProfile,
  decayedWeight,
  rankCandidates,
  scoreProperty,
  topKeys,
  weightedQuantile,
  type MatchEvent,
  type MatchProperty,
} from '@/lib/match/score'

const now = new Date('2026-12-24T12:00:00Z')
const daysAgo = (d: number) => new Date(now.getTime() - d * 86_400_000)

let seq = 0
function prop(over: Partial<MatchProperty> = {}): MatchProperty {
  seq += 1
  return {
    id: `p${seq}`,
    type: 'apartment',
    dealType: 'sale',
    region: 'Toshkent shahri',
    district: 'Yunusobod',
    price: 1_000_000_000,
    rooms: 3,
    areaM2: 80,
    ...over,
  }
}

describe('decayedWeight', () => {
  it('uses kind weights and halves every 30 days', () => {
    expect(decayedWeight('view', now, now)).toBe(1)
    expect(decayedWeight('appointment', now, now)).toBe(5)
    expect(decayedWeight('favorite', daysAgo(30), now)).toBeCloseTo(1.5)
  })
  it('ignores events older than 90 days', () => {
    expect(decayedWeight('inquiry', daysAgo(91), now)).toBe(0)
  })
})

describe('weighted statistics', () => {
  it('computes a weighted median', () => {
    expect(weightedQuantile([{ value: 1, weight: 1 }, { value: 10, weight: 5 }], 0.5)).toBe(10)
    expect(weightedQuantile([], 0.5)).toBeNull()
  })
  it('band is median ± IQR with a minimum spread', () => {
    const b = band([{ value: 100, weight: 1 }])
    expect(b).toEqual({ median: 100, low: 85, high: 115 })
    const wide = band([10, 20, 30, 40, 50].map((value) => ({ value, weight: 1 })))
    expect(wide?.median).toBe(30)
    expect(wide?.low).toBe(10)
    expect(wide?.high).toBe(50)
  })
})

describe('buildProfile + scoreProperty', () => {
  const events: MatchEvent[] = [
    { kind: 'favorite', createdAt: daysAgo(1), property: prop({ district: 'Yunusobod', price: 900_000_000 }) },
    { kind: 'view', createdAt: daysAgo(2), property: prop({ district: 'Yunusobod', price: 1_100_000_000 }) },
    { kind: 'view', createdAt: daysAgo(5), property: prop({ district: 'Chilonzor', rooms: 2, price: 700_000_000 }) },
  ]
  const profile = buildProfile(events, [], now)

  it('prefers the strongest district, type, price band and rooms', () => {
    const good = scoreProperty(profile, prop({ district: 'Yunusobod', price: 1_000_000_000 }))
    const bad = scoreProperty(profile, prop({ district: 'Sergeli', type: 'warehouse', price: 9_000_000_000, rooms: 8, areaM2: 900 }))
    expect(good.score).toBeGreaterThan(80)
    expect(bad.score).toBeLessThan(15)
    expect(good.reasons).toContainEqual({ code: 'district', district: 'Yunusobod' })
    expect(good.reasons).toContainEqual({ code: 'budget' })
    expect(good.reasons).toContainEqual({ code: 'type', type: 'apartment' })
    expect(good.reasons).toContainEqual({ code: 'rooms', rooms: 3 })
  })

  it('penalizes the other deal type', () => {
    const sale = scoreProperty(profile, prop())
    const rent = scoreProperty(profile, prop({ dealType: 'rent' }))
    expect(rent.score).toBeLessThan(sale.score / 2)
  })

  it('learns from saved searches', () => {
    const p = buildProfile([], [{ type: 'house', region: 'Samarqand', priceMin: 300_000_000, priceMax: 500_000_000 }], now)
    const match = scoreProperty(p, prop({ type: 'house', region: 'Samarqand', district: 'Markaz', price: 400_000_000 }))
    expect(match.reasons).toContainEqual({ code: 'region', region: 'Samarqand' })
    expect(match.reasons).toContainEqual({ code: 'budget' })
    expect(topKeys(p.types, 3)).toEqual(['house'])
  })

  it('ranks by score and drops non-matches', () => {
    const a = prop({ district: 'Sergeli', type: 'shop', price: 50_000_000_000, rooms: 20, areaM2: 5000, dealType: 'rent', region: 'Navoiy' })
    const b = prop()
    const c = prop({ district: 'Chilonzor', rooms: 2, price: 700_000_000 })
    const ranked = rankCandidates(profile, [a, c, b], 10)
    expect(ranked[0]?.property.id).toBe(b.id)
    expect(ranked.map((r) => r.property.id)).not.toContain(a.id)
  })

  it('empty profile scores nothing', () => {
    const empty = buildProfile([], [], now)
    expect(empty.totalWeight).toBe(0)
    expect(rankCandidates(empty, [prop()], 5)).toEqual([])
  })
})
