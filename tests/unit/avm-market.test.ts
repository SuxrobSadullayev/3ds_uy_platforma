import { describe, expect, it } from 'vitest'
import { buildDistrictStats, lastMonths } from '@/lib/avm/market'

describe('market stats', () => {
  it('lastMonths spans years', () => {
    expect(lastMonths(new Date(Date.UTC(2026, 1, 15)), 3)).toEqual(['2025-12', '2026-01', '2026-02'])
  })
  it('builds series, growth and listing counts', () => {
    const months = ['2026-01', '2026-02', '2026-03']
    const stats = buildDistrictStats(
      [
        { region: 'R', district: 'A', month: '2026-01', medianPpm2: 100, samples: 2 },
        { region: 'R', district: 'A', month: '2026-03', medianPpm2: 110, samples: 3 },
        { region: 'R', district: 'B', month: '2026-02', medianPpm2: 50, samples: 1 },
      ],
      months,
      [{ region: 'R', district: 'A', count: 4 }, { region: 'R', district: 'C', count: 1 }],
    )
    const a = stats.find((s) => s.district === 'A')!
    expect(a.series.map((s) => s.medianPpm2)).toEqual([100, null, 110])
    expect(a.growthPercent).toBeCloseTo(10, 6)
    expect(a.latestPpm2).toBe(110)
    expect(a.activeListings).toBe(4)
    expect(stats.find((s) => s.district === 'B')!.growthPercent).toBeNull()
    expect(stats.find((s) => s.district === 'C')!.latestPpm2).toBeNull()
    expect(stats[0]!.district).toBe('A')
  })
})
