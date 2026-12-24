/**
 * AI Match — explainable content-based recommendations (TZ 5.2).
 * Pure functions: a preference profile is learned from implicit feedback (views, favorites,
 * inquiries, appointments; time-decayed) and saved searches, then candidates are scored against it.
 */

export type MatchEventKind = 'view' | 'favorite' | 'inquiry' | 'appointment'

export const EVENT_WEIGHTS: Record<MatchEventKind, number> = { view: 1, favorite: 3, inquiry: 4, appointment: 5 }
/** A saved search is an explicit statement of intent — weighted like an inquiry. */
export const SAVED_SEARCH_WEIGHT = 4
export const WINDOW_DAYS = 90
export const HALF_LIFE_DAYS = 30

const DAY_MS = 24 * 60 * 60 * 1000

export type MatchProperty = {
  id: string
  type: string
  dealType: string
  region: string
  district: string
  price: number
  rooms: number
  areaM2: number
}

export type MatchEvent = { kind: MatchEventKind; createdAt: Date; property: MatchProperty }

/** The subset of catalog filters the profile learns from. */
export type SearchPreference = {
  type?: string
  dealType?: string
  region?: string
  district?: string
  priceMin?: number
  priceMax?: number
  rooms?: number
  areaMin?: number
  areaMax?: number
}

export type Band = { median: number; low: number; high: number }

export type MatchProfile = {
  types: Map<string, number>
  dealTypes: Map<string, number>
  regions: Map<string, number>
  /** key: `${region}|${district}` */
  districts: Map<string, number>
  rooms: Map<number, number>
  price: Band | null
  area: Band | null
  totalWeight: number
}

export type MatchReason =
  | { code: 'district'; district: string }
  | { code: 'region'; region: string }
  | { code: 'type'; type: string }
  | { code: 'budget' }
  | { code: 'rooms'; rooms: number }
  | { code: 'area' }

export type ScoredProperty<P extends MatchProperty = MatchProperty> = { property: P; score: number; reasons: MatchReason[] }

type Sample = { value: number; weight: number }

export function districtKey(region: string, district: string): string {
  return `${region}|${district}`
}

/** Exponential time decay: weight halves every HALF_LIFE_DAYS; 0 outside the window or in the future beyond a day. */
export function decayedWeight(kind: MatchEventKind, createdAt: Date, now: Date): number {
  const ageDays = (now.getTime() - createdAt.getTime()) / DAY_MS
  if (ageDays > WINDOW_DAYS || ageDays < -1) return 0
  return EVENT_WEIGHTS[kind] * Math.pow(0.5, Math.max(0, ageDays) / HALF_LIFE_DAYS)
}

/** Weighted quantile (q in [0,1]) using the lower weighted-percentile definition. */
export function weightedQuantile(samples: Sample[], q: number): number | null {
  const valid = samples.filter((s) => s.weight > 0 && Number.isFinite(s.value))
  if (valid.length === 0) return null
  const sorted = [...valid].sort((a, b) => a.value - b.value)
  const total = sorted.reduce((sum, s) => sum + s.weight, 0)
  const target = q * total
  let cum = 0
  for (const s of sorted) {
    cum += s.weight
    if (cum >= target - 1e-9) return s.value
  }
  return sorted[sorted.length - 1]?.value ?? null
}

/** Weighted median ± IQR, never narrower than ±minSpread of the median. */
export function band(samples: Sample[], minSpread = 0.15): Band | null {
  const median = weightedQuantile(samples, 0.5)
  const q1 = weightedQuantile(samples, 0.25)
  const q3 = weightedQuantile(samples, 0.75)
  if (median === null || q1 === null || q3 === null || median <= 0) return null
  const spread = Math.max(q3 - q1, median * minSpread)
  return { median, low: Math.max(0, median - spread), high: median + spread }
}

function add<K>(map: Map<K, number>, key: K, w: number): void {
  map.set(key, (map.get(key) ?? 0) + w)
}

export function buildProfile(events: MatchEvent[], searches: SearchPreference[], now: Date): MatchProfile {
  const profile: MatchProfile = {
    types: new Map(),
    dealTypes: new Map(),
    regions: new Map(),
    districts: new Map(),
    rooms: new Map(),
    price: null,
    area: null,
    totalWeight: 0,
  }
  const prices: Sample[] = []
  const areas: Sample[] = []

  for (const e of events) {
    const w = decayedWeight(e.kind, e.createdAt, now)
    if (w <= 0) continue
    const p = e.property
    profile.totalWeight += w
    add(profile.types, p.type, w)
    add(profile.dealTypes, p.dealType, w)
    add(profile.regions, p.region, w)
    add(profile.districts, districtKey(p.region, p.district), w)
    add(profile.rooms, p.rooms, w)
    if (p.price > 0) prices.push({ value: p.price, weight: w })
    if (p.areaM2 > 0) areas.push({ value: p.areaM2, weight: w })
  }

  for (const s of searches) {
    const w = SAVED_SEARCH_WEIGHT
    profile.totalWeight += w
    if (s.type) add(profile.types, s.type, w)
    if (s.dealType) add(profile.dealTypes, s.dealType, w)
    if (s.region) add(profile.regions, s.region, w)
    if (s.region && s.district) add(profile.districts, districtKey(s.region, s.district), w)
    if (s.rooms !== undefined) add(profile.rooms, s.rooms, w)
    pushRange(prices, s.priceMin, s.priceMax, w)
    pushRange(areas, s.areaMin, s.areaMax, w)
  }

  profile.price = band(prices)
  profile.area = band(areas)
  return profile
}

function pushRange(target: Sample[], min: number | undefined, max: number | undefined, w: number): void {
  const lo = min !== undefined && min > 0 ? min : undefined
  const hi = max !== undefined && max > 0 ? max : undefined
  if (lo !== undefined && hi !== undefined) {
    target.push({ value: lo, weight: w / 2 }, { value: hi, weight: w / 2 })
  } else if (lo !== undefined || hi !== undefined) {
    target.push({ value: (lo ?? hi) as number, weight: w })
  }
}

function share<K>(map: Map<K, number>, key: K): number {
  const v = map.get(key) ?? 0
  if (v === 0) return 0
  let max = 0
  for (const x of map.values()) max = Math.max(max, x)
  return max > 0 ? v / max : 0
}

/** 1 inside the band, falling linearly to 0 one band-width outside it. */
function bandFit(b: Band, value: number): number {
  if (value >= b.low && value <= b.high) return 1
  const width = Math.max(b.high - b.low, 1)
  const dist = value < b.low ? b.low - value : value - b.high
  return Math.max(0, 1 - dist / width)
}

const POINTS = { district: 30, region: 10, type: 20, price: 25, rooms: 15, area: 10 } as const
const REASON_THRESHOLD = 0.5

/** Score 0..100 with human-readable reasons. Deal type acts as a multiplier (sale vs rent are separate markets). */
export function scoreProperty(profile: MatchProfile, p: MatchProperty): { score: number; reasons: MatchReason[] } {
  const reasons: MatchReason[] = []
  let points = 0

  const d = share(profile.districts, districtKey(p.region, p.district))
  if (d > 0) {
    points += POINTS.district * d
    if (d >= REASON_THRESHOLD) reasons.push({ code: 'district', district: p.district })
  } else {
    const r = share(profile.regions, p.region)
    points += POINTS.region * r
    if (r >= REASON_THRESHOLD) reasons.push({ code: 'region', region: p.region })
  }

  const t = share(profile.types, p.type)
  points += POINTS.type * t
  if (t >= REASON_THRESHOLD) reasons.push({ code: 'type', type: p.type })

  if (profile.price) {
    const f = bandFit(profile.price, p.price)
    points += POINTS.price * f
    if (f >= 1) reasons.push({ code: 'budget' })
  }

  let roomsFit = share(profile.rooms, p.rooms)
  if (roomsFit < REASON_THRESHOLD) {
    roomsFit = Math.max(roomsFit, 0.5 * Math.max(share(profile.rooms, p.rooms - 1), share(profile.rooms, p.rooms + 1)))
  }
  points += POINTS.rooms * roomsFit
  if (share(profile.rooms, p.rooms) >= REASON_THRESHOLD) reasons.push({ code: 'rooms', rooms: p.rooms })

  if (profile.area) {
    const f = bandFit(profile.area, p.areaM2)
    points += POINTS.area * f
    if (f >= 1) reasons.push({ code: 'area' })
  }

  const deal = profile.dealTypes.size > 0 ? share(profile.dealTypes, p.dealType) : 1
  const score = Math.round(points * (0.3 + 0.7 * deal))
  return { score: Math.min(100, Math.max(0, score)), reasons }
}

/** Ranks candidates, dropping zero scores. Ties go to the earlier candidate (callers order by recency). */
export function rankCandidates<P extends MatchProperty>(profile: MatchProfile, candidates: P[], limit: number): ScoredProperty<P>[] {
  return candidates
    .map((property, i) => ({ property, i, ...scoreProperty(profile, property) }))
    .filter((s) => s.score > 0)
    .sort((a, b) => b.score - a.score || a.i - b.i)
    .slice(0, limit)
    .map(({ property, score, reasons }) => ({ property, score, reasons }))
}

/** Top keys of a weight map, highest first — used for the SQL candidate prefilter. */
export function topKeys<K>(map: Map<K, number>, n: number): K[] {
  return [...map.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, n)
    .map(([k]) => k)
}

export function hasSignal(profile: MatchProfile): boolean {
  return profile.totalWeight > 0
}
