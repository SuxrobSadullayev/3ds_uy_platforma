// Market statistics aggregation (pure). Input rows come from a monthly percentile query.
import { percentChange } from './model'

export type MonthlyRow = { region: string; district: string; month: string; medianPpm2: number; samples: number }

export type DistrictStats = {
  region: string
  district: string
  /** one entry per month of the window, null where there was no data */
  series: { month: string; medianPpm2: number | null }[]
  latestPpm2: number | null
  /** change between the first and the last month that have data, percent */
  growthPercent: number | null
  samples: number
  activeListings: number
}

/** "YYYY-MM" labels of the last `count` months ending with `end` (inclusive), oldest first. */
export function lastMonths(end: Date, count: number): string[] {
  return Array.from({ length: count }, (_, i) => {
    const d = new Date(Date.UTC(end.getUTCFullYear(), end.getUTCMonth() - (count - 1 - i), 1))
    return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`
  })
}

const key = (r: { region: string; district: string }) => `${r.region}\u0000${r.district}`

export function buildDistrictStats(
  rows: MonthlyRow[],
  months: string[],
  listings: { region: string; district: string; count: number }[],
): DistrictStats[] {
  const groups = new Map<string, MonthlyRow[]>()
  for (const r of rows) groups.set(key(r), [...(groups.get(key(r)) ?? []), r])
  const listingMap = new Map(listings.map((l) => [key(l), l.count]))
  for (const l of listings) if (!groups.has(key(l))) groups.set(key(l), [])

  return [...groups.entries()]
    .map(([k, list]) => {
      const [region = '', district = ''] = k.split('\u0000')
      const byMonth = new Map(list.map((r) => [r.month, r.medianPpm2]))
      const series = months.map((month) => ({ month, medianPpm2: byMonth.get(month) ?? null }))
      const withData = series.filter((s): s is { month: string; medianPpm2: number } => s.medianPpm2 !== null)
      const first = withData[0]
      const last = withData[withData.length - 1]
      return {
        region,
        district,
        series,
        latestPpm2: last?.medianPpm2 ?? null,
        growthPercent: first && last && first !== last ? percentChange(first.medianPpm2, last.medianPpm2) : null,
        samples: list.reduce((s, r) => s + r.samples, 0),
        activeListings: listingMap.get(k) ?? 0,
      }
    })
    .sort((a, b) => b.activeListings - a.activeListings || b.samples - a.samples)
}
