/** Fills a daily series so every key is present (missing days = 0), in the order of `keys`. */
export function fillDaily(keys: readonly string[], rows: readonly { day: string; value: number }[]): { day: string; value: number }[] {
  const byDay = new Map<string, number>()
  for (const r of rows) byDay.set(r.day, (byDay.get(r.day) ?? 0) + r.value)
  return keys.map((day) => ({ day, value: byDay.get(day) ?? 0 }))
}

/** Count rows keyed by an enum → full record over `keys` (missing = 0), unknown keys dropped. */
export function countsByKey<K extends string>(keys: readonly K[], rows: readonly { key: string; value: number }[]): Record<K, number> {
  const out = Object.fromEntries(keys.map((k) => [k, 0])) as Record<K, number>
  for (const r of rows) if ((keys as readonly string[]).includes(r.key)) out[r.key as K] += r.value
  return out
}

/** Percentage with one decimal; 0 when the denominator is 0. */
export function percent(part: number, whole: number): number {
  return whole > 0 ? Math.round((part / whole) * 1000) / 10 : 0
}

/** Escapes LIKE wildcards so user search text matches literally. */
export function escapeLike(s: string): string {
  return s.replace(/[\\%_]/g, (c) => `\\${c}`)
}

/** "AA1234567" → "•••••4567" */
export function maskTail(last4: string): string {
  return `•••••${last4}`
}

export const PAGE_SIZE = 25

/** Page number from a query param: positive integer, default 1, capped to keep OFFSET sane. */
export function parsePage(raw: string | string[] | undefined): number {
  const n = Number(Array.isArray(raw) ? raw[0] : raw)
  return Number.isInteger(n) && n >= 1 ? Math.min(n, 10_000) : 1
}

const ALPHA = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz'
const DIGITS = '23456789'

/**
 * Temporary password: 16 chars from an unambiguous alphabet with at least one letter and one digit
 * (satisfies the platform password policy). `random(n)` must return a uniform integer in [0, n).
 */
export function tempPassword(random: (n: number) => number, length = 16): string {
  const all = ALPHA + DIGITS
  const chars = Array.from({ length }, () => all[random(all.length)] ?? 'x')
  chars[random(length)] = DIGITS[random(DIGITS.length)] ?? '7'
  if (!chars.some((c) => ALPHA.includes(c))) chars[0] = ALPHA[random(ALPHA.length)] ?? 'k'
  if (!chars.some((c) => DIGITS.includes(c))) chars[length - 1] = DIGITS[random(DIGITS.length)] ?? '7'
  return chars.join('')
}

type Param = string | string[] | undefined

/** First value of a query param, trimmed and length-capped; undefined when empty. */
export function pickString(raw: Param, max = 200): string | undefined {
  const v = (Array.isArray(raw) ? raw[0] : raw)?.trim()
  return v ? v.slice(0, max) : undefined
}

/** Query param narrowed to one of `values`, else undefined. */
export function pickEnum<T extends string>(raw: Param, values: readonly T[]): T | undefined {
  const v = pickString(raw)
  return v !== undefined && (values as readonly string[]).includes(v) ? (v as T) : undefined
}
