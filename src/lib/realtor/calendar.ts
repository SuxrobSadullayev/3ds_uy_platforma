// Calendar helpers in Asia/Tashkent (UTC+5, no daylight saving time).

const OFFSET_MS = 5 * 60 * 60 * 1000
const DAY_MS = 24 * 60 * 60 * 1000
const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/
const LOCAL_DT = /^(\d{4}-\d{2}-\d{2})T(\d{2}):(\d{2})$/

export type CalendarView = 'week' | 'month'

/** Tashkent calendar date (YYYY-MM-DD) of an instant. */
export function tashkentDateKey(d: Date): string {
  return new Date(d.getTime() + OFFSET_MS).toISOString().slice(0, 10)
}

/** Midnight Tashkent of an ISO date, as an instant. */
export function tashkentMidnight(date: string): Date {
  return new Date(Date.parse(`${date}T00:00:00Z`) - OFFSET_MS)
}

/** Parses a `<input type="datetime-local">` value as Tashkent wall time. */
export function parseTashkentLocal(value: string): Date | null {
  const m = LOCAL_DT.exec(value)
  if (!m) return null
  const t = Date.parse(`${m[1]}T${m[2]}:${m[3]}:00+05:00`)
  return Number.isNaN(t) ? null : new Date(t)
}

/** Value for `<input type="datetime-local">` showing an instant in Tashkent time. */
export function toTashkentLocalInput(d: Date): string {
  return new Date(d.getTime() + OFFSET_MS).toISOString().slice(0, 16)
}

function isValidIsoDate(s: string): boolean {
  return ISO_DATE.test(s) && !Number.isNaN(Date.parse(`${s}T00:00:00Z`)) && new Date(`${s}T00:00:00Z`).toISOString().startsWith(s)
}

function shiftDays(date: string, days: number): string {
  return new Date(Date.parse(`${date}T00:00:00Z`) + days * DAY_MS).toISOString().slice(0, 10)
}

/**
 * Range shown by the calendar: a Monday-based week or a whole month around `anchor`
 * (falls back to `today` when the anchor is missing or invalid).
 */
export function calendarRange(
  view: CalendarView,
  anchor: string | undefined,
  today: string,
): { start: Date; end: Date; days: string[]; prev: string; next: string; first: string } {
  const a = anchor && isValidIsoDate(anchor) ? anchor : today
  let first: string
  let count: number
  let prev: string
  let next: string
  if (view === 'week') {
    const dow = (new Date(`${a}T00:00:00Z`).getUTCDay() + 6) % 7 // Monday = 0
    first = shiftDays(a, -dow)
    count = 7
    prev = shiftDays(first, -7)
    next = shiftDays(first, 7)
  } else {
    first = `${a.slice(0, 8)}01`
    const [y, m] = [Number(a.slice(0, 4)), Number(a.slice(5, 7))]
    count = new Date(Date.UTC(y, m, 0)).getUTCDate()
    prev = new Date(Date.UTC(y, m - 2, 1)).toISOString().slice(0, 10)
    next = new Date(Date.UTC(y, m, 1)).toISOString().slice(0, 10)
  }
  const days = Array.from({ length: count }, (_, i) => shiftDays(first, i))
  const last = days[days.length - 1] ?? first
  return { start: tashkentMidnight(first), end: tashkentMidnight(shiftDays(last, 1)), days, prev, next, first }
}
