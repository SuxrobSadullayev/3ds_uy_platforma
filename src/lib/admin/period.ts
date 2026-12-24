/** Uzbekistan is UTC+5 all year (no DST since 1992), so a fixed offset is exact. */
export const TASHKENT_OFFSET_MS = 5 * 3600 * 1000

export const PERIODS = ['day', 'week', 'month', 'year'] as const
export type Period = (typeof PERIODS)[number]

export type Range = { start: Date; end: Date }

const DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/

/** Parses YYYY-MM-DD as a calendar date; returns null for malformed or impossible dates. */
export function parseLocalDate(s: string): { y: number; m: number; d: number } | null {
  const match = DATE_RE.exec(s)
  if (!match) return null
  const [y, m, d] = [Number(match[1]), Number(match[2]), Number(match[3])]
  const probe = new Date(Date.UTC(y, m - 1, d))
  if (probe.getUTCFullYear() !== y || probe.getUTCMonth() !== m - 1 || probe.getUTCDate() !== d) return null
  return { y, m, d }
}

/** UTC instant of 00:00 Tashkent time on the given calendar day (month may overflow, Date.UTC normalizes). */
function tashkentMidnight(y: number, m: number, d: number): Date {
  return new Date(Date.UTC(y, m - 1, d) - TASHKENT_OFFSET_MS)
}

/** Calendar date (YYYY-MM-DD) in Tashkent for an instant. */
export function tashkentDateKey(instant: Date): string {
  return new Date(instant.getTime() + TASHKENT_OFFSET_MS).toISOString().slice(0, 10)
}

/** Half-open [start, end) range of the day/ISO week (Mon–Sun)/month/year containing `anchor`, in Tashkent time. */
export function periodRange(period: Period, anchor: string): Range | null {
  const p = parseLocalDate(anchor)
  if (!p) return null
  const { y, m, d } = p
  switch (period) {
    case 'day':
      return { start: tashkentMidnight(y, m, d), end: tashkentMidnight(y, m, d + 1) }
    case 'week': {
      const dow = (new Date(Date.UTC(y, m - 1, d)).getUTCDay() + 6) % 7 // Monday = 0
      return { start: tashkentMidnight(y, m, d - dow), end: tashkentMidnight(y, m, d - dow + 7) }
    }
    case 'month':
      return { start: tashkentMidnight(y, m, 1), end: tashkentMidnight(y, m + 1, 1) }
    case 'year':
      return { start: tashkentMidnight(y, 1, 1), end: tashkentMidnight(y + 1, 1, 1) }
  }
}

/** Range from two inclusive calendar dates (either may be missing). Invalid dates are ignored. */
export function dateSpan(from?: string, to?: string): { start?: Date; end?: Date } {
  const f = from ? parseLocalDate(from) : null
  const t = to ? parseLocalDate(to) : null
  return {
    start: f ? tashkentMidnight(f.y, f.m, f.d) : undefined,
    end: t ? tashkentMidnight(t.y, t.m, t.d + 1) : undefined,
  }
}

/** The last `days` Tashkent calendar dates ending today, oldest first. */
export function lastDays(days: number, now: Date = new Date()): string[] {
  const today = tashkentDateKey(now)
  const p = parseLocalDate(today)
  if (!p) return []
  return Array.from({ length: days }, (_, i) =>
    new Date(Date.UTC(p.y, p.m - 1, p.d - (days - 1 - i))).toISOString().slice(0, 10),
  )
}
