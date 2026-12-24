import { tashkentLocalToUtc, utcToTashkentLocal } from './rules'

export type ReportRange = { from: Date; to: Date; fromInput: string; toInput: string }

const DAY_MS = 86_400_000
const MAX_RANGE_MS = 5 * 366 * DAY_MS

/**
 * Report period from "YYYY-MM-DD" inputs in Tashkent time; `to` is inclusive.
 * Defaults to the current calendar year; invalid or reversed input falls back to the default.
 */
export function parseReportRange(fromRaw: string | undefined, toRaw: string | undefined, now: Date): ReportRange {
  const today = utcToTashkentLocal(now).slice(0, 10)
  const defFrom = `${today.slice(0, 4)}-01-01`
  const parse = (v: string | undefined) => (v && /^\d{4}-\d{2}-\d{2}$/.test(v) ? tashkentLocalToUtc(`${v}T00:00`) : null)
  let from = parse(fromRaw)
  let toStart = parse(toRaw)
  let fromInput = fromRaw ?? defFrom
  let toInput = toRaw ?? today
  if (!from || !toStart || toStart.getTime() < from.getTime() || toStart.getTime() - from.getTime() > MAX_RANGE_MS) {
    from = tashkentLocalToUtc(`${defFrom}T00:00`) as Date
    toStart = tashkentLocalToUtc(`${today}T00:00`) as Date
    fromInput = defFrom
    toInput = today
  }
  return { from, to: new Date(toStart.getTime() + DAY_MS), fromInput, toInput }
}
