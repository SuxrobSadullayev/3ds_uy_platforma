// Deterministic helpers for the demo seed, so every run produces the same data.

export type Rng = {
  /** float in [0, 1) */
  next: () => number
  /** integer in [min, max] inclusive */
  int: (min: number, max: number) => number
  /** float in [min, max) */
  float: (min: number, max: number) => number
  pick: <T>(items: readonly T[]) => T
  chance: (p: number) => boolean
}

/** mulberry32: tiny, fast, well-distributed 32-bit PRNG. */
export function createRng(seed: number): Rng {
  let a = seed >>> 0
  const next = () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
  return {
    next,
    int: (min, max) => {
      if (max < min) throw new RangeError(`int(): max ${max} < min ${min}`)
      return min + Math.floor(next() * (max - min + 1))
    },
    float: (min, max) => min + next() * (max - min),
    pick: (items) => {
      if (items.length === 0) throw new RangeError('pick(): empty list')
      return items[Math.floor(next() * items.length)] as (typeof items)[number]
    },
    chance: (p) => next() < p,
  }
}

/** Rounds so'm to a "market-looking" figure: to the nearest `step` (default 1 mln). */
export function roundPrice(amount: number, step = 1_000_000): number {
  if (step <= 0) throw new RangeError('step must be positive')
  return Math.max(step, Math.round(amount / step) * step)
}

/**
 * Monthly price points ending at `currentPrice` (oldest first). Walks backwards removing a
 * small monthly appreciation (`monthlyGrowth`) plus noise, so charts show a realistic trend.
 */
export function priceHistory(
  currentPrice: number,
  months: number,
  rng: Rng,
  opts: { monthlyGrowth?: number; noise?: number; step?: number } = {},
): number[] {
  if (!Number.isInteger(months) || months < 1) throw new RangeError('months must be a positive integer')
  const { monthlyGrowth = 0.008, noise = 0.012, step = 100_000 } = opts
  const points = [currentPrice]
  let p = currentPrice
  for (let i = 1; i < months; i++) {
    p = p / (1 + monthlyGrowth + rng.float(-noise, noise))
    points.unshift(roundPrice(p, step))
  }
  return points
}

/** Point within ~`radiusKm` of a center, for plausible map pins inside a district. */
export function jitterCoord(lat: number, lng: number, radiusKm: number, rng: Rng): { lat: number; lng: number } {
  const dLat = rng.float(-radiusKm, radiusKm) / 111
  const dLng = rng.float(-radiusKm, radiusKm) / (111 * Math.cos((lat * Math.PI) / 180))
  return { lat: Number((lat + dLat).toFixed(6)), lng: Number((lng + dLng).toFixed(6)) }
}
