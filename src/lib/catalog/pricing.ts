/** Pure listing helpers shared by catalog queries, cards and the property page. */

export type DiscountInput = {
  price: number
  discountPercent: number | null
  discountUntil: Date | string | null
}

export type EffectivePrice = {
  /** price the buyer pays now */
  price: number
  /** list price before the discount; equals `price` when no discount is active */
  original: number
  discountPercent: number | null
  discountUntil: Date | null
}

/** A discount is active when 0 < percent < 100 and its deadline (if any) is in the future. Mirrors the SQL in queries.ts. */
export function effectivePrice(p: DiscountInput, now: Date = new Date()): EffectivePrice {
  const until = p.discountUntil ? new Date(p.discountUntil) : null
  const pct = p.discountPercent ?? 0
  const active = pct > 0 && pct < 100 && (until === null || until.getTime() > now.getTime())
  if (!active) return { price: p.price, original: p.price, discountPercent: null, discountUntil: null }
  return { price: Math.round((p.price * (100 - pct)) / 100), original: p.price, discountPercent: pct, discountUntil: until }
}

/** Whole so'm per m², or null when the area is unknown. */
export function pricePerM2(price: number, areaM2: number): number | null {
  if (!Number.isFinite(areaM2) || areaM2 <= 0 || !Number.isFinite(price)) return null
  return Math.round(price / areaM2)
}

/** "+998901234567" -> "+998 90 *** ** 67" (shown to signed-out visitors). */
export function maskPhone(phone: string): string {
  const d = phone.replace(/\D/g, '')
  const m = d.match(/^998(\d{2})\d{5}(\d{2})$/)
  if (m) return `+998 ${m[1]} *** ** ${m[2]}`
  return d.length > 4 ? `${'*'.repeat(d.length - 2)}${d.slice(-2)}` : '***'
}

const TOUR_HOSTS = [/^my\.matterport\.com$/, /^([a-z0-9-]+\.)*cloudpano\.com$/]

/** Only https Matterport / CloudPano tour URLs may be embedded (also enforced by the CSP frame-src). */
export function isAllowedTourUrl(raw: string | null | undefined): raw is string {
  if (!raw) return false
  try {
    const u = new URL(raw)
    return u.protocol === 'https:' && u.username === '' && u.password === '' && TOUR_HOSTS.some((re) => re.test(u.hostname))
  } catch {
    return false
  }
}

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
export const COMPARE_MAX = 3

/** "a,b,c" -> up to 3 unique, valid UUIDs (lower-cased), order preserved. */
export function parseCompareIds(raw: string | string[] | undefined | null): string[] {
  const parts = (Array.isArray(raw) ? raw.join(',') : (raw ?? '')).split(',')
  const out: string[] = []
  for (const p of parts) {
    const id = p.trim().toLowerCase()
    if (UUID_RE.test(id) && !out.includes(id)) out.push(id)
    if (out.length === COMPARE_MAX) break
  }
  return out
}

export function isUuid(v: string): boolean {
  return UUID_RE.test(v)
}
