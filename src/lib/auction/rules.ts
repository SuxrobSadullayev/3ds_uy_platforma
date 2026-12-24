/**
 * Pure e-auction rules (no DB, no Next). Shared by server actions, jobs, the SSE stream and the UI.
 * Money is whole so'm (integers).
 */

export type AuctionType = 'open' | 'sealed' | 'timed'
export type AuctionStatus = 'draft' | 'scheduled' | 'live' | 'ended' | 'finalized' | 'cancelled'

export const MIN_LEAD_MS = 5 * 60 * 1000
export const MIN_DURATION_MS = 10 * 60 * 1000
export const MAX_DURATION_MS = 30 * 24 * 3600 * 1000
export const MAX_ANTI_SNIPING_SECONDS = 1800
/** Winner must pay within 5 banking days; approximated as 7 calendar days. */
export const PAYMENT_DUE_DAYS = 7
export const MAX_DEPOSIT_RATIO = 0.5

type Timing = { status: AuctionStatus; startsAt: Date; endsAt: Date }

/** Status the auction should have at `now` (scheduled→live→ended happen by time; the rest only by people). */
export function effectiveStatus(a: Timing, now: Date): AuctionStatus {
  const t = now.getTime()
  if (a.status === 'scheduled') {
    if (t >= a.endsAt.getTime()) return 'ended'
    return t >= a.startsAt.getTime() ? 'live' : 'scheduled'
  }
  if (a.status === 'live') return t >= a.endsAt.getTime() ? 'ended' : 'live'
  return a.status
}

type Pricing = { type: AuctionType; startingPrice: number; currentPrice: number; minIncrement: number; bidCount: number }

/** Smallest acceptable next bid. Sealed bids and the first open bid start at the starting price. */
export function minNextBid(a: Pricing): number {
  if (a.type === 'sealed' || a.bidCount === 0) return a.startingPrice
  return a.currentPrice + a.minIncrement
}

/** Quick-bid amounts for the bid panel: the minimum and a few increments above it. */
export function bidSuggestions(minBid: number, increment: number): number[] {
  return [0, 1, 2, 5].map((k) => minBid + k * increment)
}

/**
 * Anti-sniping: a bid on an open auction placed within the last `seconds` pushes the end so that
 * exactly `seconds` remain. Timed auctions have a hard deadline; sealed bids never extend.
 */
export function extendedEndsAt(type: AuctionType, endsAt: Date, now: Date, seconds: number): Date {
  if (type !== 'open' || seconds <= 0) return endsAt
  const floor = now.getTime() + seconds * 1000
  return floor > endsAt.getTime() ? new Date(floor) : endsAt
}

export type BidRejection = 'not_live' | 'invalid_amount' | 'too_low' | 'already_leading' | 'sealed_already_bid'

export type BidCheck =
  | { ok: true; endsAt: Date; /** false for sealed: the public price stays hidden */ updatesPrice: boolean }
  | { ok: false; reason: BidRejection; minBid: number }

export function checkBid(input: {
  auction: Timing & Pricing & { antiSnipingSeconds: number }
  amount: number
  now: Date
  userId: string
  /** user id of the current highest bid (open/timed), null when there are no bids */
  leaderUserId: string | null
  /** whether the user already placed a bid on this auction (matters for sealed) */
  userHasBid: boolean
}): BidCheck {
  const { auction: a, amount, now } = input
  const minBid = minNextBid(a)
  if (a.status !== 'live' || effectiveStatus(a, now) !== 'live') return { ok: false, reason: 'not_live', minBid }
  if (!Number.isSafeInteger(amount) || amount <= 0) return { ok: false, reason: 'invalid_amount', minBid }
  if (a.type === 'sealed') {
    if (input.userHasBid) return { ok: false, reason: 'sealed_already_bid', minBid }
    if (amount < minBid) return { ok: false, reason: 'too_low', minBid }
    return { ok: true, endsAt: a.endsAt, updatesPrice: false }
  }
  if (input.leaderUserId === input.userId) return { ok: false, reason: 'already_leading', minBid }
  if (amount < minBid) return { ok: false, reason: 'too_low', minBid }
  return { ok: true, endsAt: extendedEndsAt(a.type, a.endsAt, now, a.antiSnipingSeconds), updatesPrice: true }
}

export type BidLike = { id: string; userId: string; amount: number; createdAt: Date }

/** Highest bid wins; on a tie the earliest bid wins (relevant for sealed bids). */
export function pickWinner<B extends BidLike>(bids: readonly B[]): B | null {
  let best: B | null = null
  for (const b of bids) {
    if (!best || b.amount > best.amount || (b.amount === best.amount && b.createdAt.getTime() < best.createdAt.getTime())) best = b
  }
  return best
}

export function paymentDueAt(endedAt: Date): Date {
  return new Date(endedAt.getTime() + PAYMENT_DUE_DAYS * 24 * 3600 * 1000)
}

export type AuctionDraft = {
  startingPrice: number
  minIncrement: number
  depositAmount: number
  participationFee: number
  startsAt: Date
  endsAt: Date
  antiSnipingSeconds: number
}

/** Business validation of a new/edited auction. Returns field → message (Uzbek, shown in the operator form). */
export function validateAuctionDraft(d: AuctionDraft, now: Date): Record<string, string> {
  const e: Record<string, string> = {}
  if (!(d.startingPrice > 0)) e.startingPrice = "Boshlang'ich narx musbat bo'lsin"
  if (!(d.minIncrement > 0)) e.minIncrement = "Qadam musbat bo'lsin"
  else if (d.startingPrice > 0 && d.minIncrement > d.startingPrice) e.minIncrement = "Qadam boshlang'ich narxdan oshmasin"
  if (!(d.depositAmount > 0)) e.depositAmount = "Garov puli musbat bo'lsin"
  else if (d.depositAmount > d.startingPrice * MAX_DEPOSIT_RATIO) e.depositAmount = "Garov puli boshlang'ich narxning 50% idan oshmasin"
  if (d.participationFee < 0) e.participationFee = "Ishtirok to'lovi manfiy bo'lmasin"
  else if (d.participationFee > d.depositAmount) e.participationFee = "Ishtirok to'lovi garov pulidan oshmasin"
  if (Number.isNaN(d.startsAt.getTime())) e.startsAt = "Boshlanish vaqti noto'g'ri"
  else if (d.startsAt.getTime() < now.getTime() + MIN_LEAD_MS) e.startsAt = 'Boshlanish vaqti kamida 5 daqiqadan keyin bo\'lsin'
  if (Number.isNaN(d.endsAt.getTime())) e.endsAt = "Tugash vaqti noto'g'ri"
  else if (!e.startsAt) {
    const len = d.endsAt.getTime() - d.startsAt.getTime()
    if (len < MIN_DURATION_MS) e.endsAt = "Auktsion kamida 10 daqiqa davom etsin"
    else if (len > MAX_DURATION_MS) e.endsAt = "Auktsion 30 kundan uzun bo'lmasin"
  }
  if (!Number.isInteger(d.antiSnipingSeconds) || d.antiSnipingSeconds < 0 || d.antiSnipingSeconds > MAX_ANTI_SNIPING_SECONDS) {
    e.antiSnipingSeconds = '0–1800 soniya oralig\'ida bo\'lsin'
  }
  return e
}

const TASHKENT_OFFSET_MS = 5 * 3600 * 1000 // UTC+5, no DST

/** "2026-12-25T10:00" entered in Tashkent time → UTC Date; null when malformed. */
export function tashkentLocalToUtc(value: string): Date | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/.exec(value)
  if (!m) return null
  const [y, mo, d, h, mi] = m.slice(1).map(Number) as [number, number, number, number, number]
  const utc = Date.UTC(y, mo - 1, d, h, mi) - TASHKENT_OFFSET_MS
  const back = new Date(utc + TASHKENT_OFFSET_MS)
  // reject overflowed dates such as 2026-02-31
  if (back.getUTCFullYear() !== y || back.getUTCMonth() !== mo - 1 || back.getUTCDate() !== d || h > 23 || mi > 59) return null
  return new Date(utc)
}

/** UTC Date → "YYYY-MM-DDTHH:mm" in Tashkent time, for datetime-local inputs. */
export function utcToTashkentLocal(d: Date): string {
  return new Date(d.getTime() + TASHKENT_OFFSET_MS).toISOString().slice(0, 16)
}

/** Remaining time split for a countdown; all zero once passed. */
export function remaining(ms: number): { days: number; hours: number; minutes: number; seconds: number; done: boolean } {
  const s = Math.max(0, Math.floor(ms / 1000))
  return { days: Math.floor(s / 86400), hours: Math.floor((s % 86400) / 3600), minutes: Math.floor((s % 3600) / 60), seconds: s % 60, done: s === 0 }
}

/** Percent the sale price exceeded the starting price (0 when no start). */
export function upliftPercent(sold: number, starting: number): number {
  if (starting <= 0) return 0
  return Math.round(((sold - starting) / starting) * 1000) / 10
}

/** pg_notify channel for an auction (identifier-safe: only [a-z0-9_]). */
export function auctionChannel(auctionId: string): string {
  const hex = auctionId.toLowerCase().replace(/-/g, '')
  if (!/^[0-9a-f]{32}$/.test(hex)) throw new Error('invalid auction id')
  return `auction_${hex}`
}

/** Spreadsheet-safe CSV cell: neutralizes formula injection and quotes when needed. */
export function csvCell(value: string | number | null | undefined): string {
  let s = value == null ? '' : String(value)
  if (typeof value === 'string' && /^[=+\-@\t\r]/.test(s)) s = `'${s}`
  return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s
}

export function csvRow(cells: (string | number | null | undefined)[]): string {
  return cells.map(csvCell).join(',')
}
