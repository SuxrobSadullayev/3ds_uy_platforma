import { describe, expect, it } from 'vitest'
import {
  auctionChannel,
  bidSuggestions,
  checkBid,
  csvCell,
  csvRow,
  effectiveStatus,
  extendedEndsAt,
  minNextBid,
  paymentDueAt,
  pickWinner,
  remaining,
  tashkentLocalToUtc,
  upliftPercent,
  utcToTashkentLocal,
  validateAuctionDraft,
  type AuctionStatus,
  type AuctionType,
} from '@/lib/auction/rules'

const T0 = new Date('2026-12-24T10:00:00Z')
const at = (sec: number) => new Date(T0.getTime() + sec * 1000)

function auction(over: Partial<{ type: AuctionType; status: AuctionStatus; bidCount: number; currentPrice: number; endsAt: Date; antiSnipingSeconds: number }> = {}) {
  return {
    type: 'open' as AuctionType,
    status: 'live' as AuctionStatus,
    startsAt: at(-3600),
    endsAt: at(3600),
    startingPrice: 1_000_000,
    currentPrice: 1_000_000,
    minIncrement: 50_000,
    bidCount: 0,
    antiSnipingSeconds: 120,
    ...over,
  }
}

describe('effectiveStatus', () => {
  const base = { startsAt: at(60), endsAt: at(600) }
  it('keeps scheduled before start', () => expect(effectiveStatus({ ...base, status: 'scheduled' }, T0)).toBe('scheduled'))
  it('scheduled becomes live at start (inclusive)', () => expect(effectiveStatus({ ...base, status: 'scheduled' }, at(60))).toBe('live'))
  it('scheduled jumps to ended when both times passed', () => expect(effectiveStatus({ ...base, status: 'scheduled' }, at(600))).toBe('ended'))
  it('live becomes ended at endsAt', () => {
    expect(effectiveStatus({ ...base, status: 'live' }, at(599))).toBe('live')
    expect(effectiveStatus({ ...base, status: 'live' }, at(600))).toBe('ended')
  })
  it.each(['draft', 'ended', 'finalized', 'cancelled'] as const)('%s never changes by time', (s) => {
    expect(effectiveStatus({ ...base, status: s }, at(10_000))).toBe(s)
  })
})

describe('minNextBid / suggestions', () => {
  it('first bid starts at starting price', () => expect(minNextBid(auction())).toBe(1_000_000))
  it('next bid = current + increment', () => expect(minNextBid(auction({ bidCount: 3, currentPrice: 1_200_000 }))).toBe(1_250_000))
  it('sealed always starts at starting price', () => expect(minNextBid(auction({ type: 'sealed', bidCount: 5, currentPrice: 9 }))).toBe(1_000_000))
  it('suggests increments above the minimum', () => expect(bidSuggestions(100, 10)).toEqual([100, 110, 120, 150]))
})

describe('extendedEndsAt (anti-sniping)', () => {
  it('extends open auction so that exactly N seconds remain', () => {
    expect(extendedEndsAt('open', at(30), T0, 120)).toEqual(at(120))
  })
  it('does not extend when more than N seconds remain', () => {
    expect(extendedEndsAt('open', at(500), T0, 120)).toEqual(at(500))
  })
  it('timed auction has a hard deadline', () => expect(extendedEndsAt('timed', at(30), T0, 120)).toEqual(at(30)))
  it('sealed never extends', () => expect(extendedEndsAt('sealed', at(30), T0, 120)).toEqual(at(30)))
  it('0 disables', () => expect(extendedEndsAt('open', at(30), T0, 0)).toEqual(at(30)))
})

describe('checkBid', () => {
  const base = { now: T0, userId: 'u1', leaderUserId: null, userHasBid: false }
  it('accepts a valid first bid', () => {
    const r = checkBid({ ...base, auction: auction(), amount: 1_000_000 })
    expect(r).toEqual({ ok: true, endsAt: at(3600), updatesPrice: true })
  })
  it('rejects bids below the minimum and reports it', () => {
    const r = checkBid({ ...base, auction: auction({ bidCount: 1, currentPrice: 1_000_000 }), amount: 1_040_000, leaderUserId: 'u2' })
    expect(r).toEqual({ ok: false, reason: 'too_low', minBid: 1_050_000 })
  })
  it('rejects non-integer / non-positive amounts', () => {
    expect(checkBid({ ...base, auction: auction(), amount: 1_000_000.5 }).ok).toBe(false)
    expect(checkBid({ ...base, auction: auction(), amount: -1 }).ok).toBe(false)
  })
  it('rejects when not live or already past endsAt', () => {
    expect(checkBid({ ...base, auction: auction({ status: 'scheduled' }), amount: 2_000_000 })).toMatchObject({ reason: 'not_live' })
    expect(checkBid({ ...base, auction: auction({ endsAt: T0 }), amount: 2_000_000 })).toMatchObject({ reason: 'not_live' })
  })
  it('rejects the current leader outbidding themselves', () => {
    const r = checkBid({ ...base, auction: auction({ bidCount: 1 }), amount: 5_000_000, leaderUserId: 'u1' })
    expect(r).toMatchObject({ ok: false, reason: 'already_leading' })
  })
  it('extends endsAt for a late open bid', () => {
    const r = checkBid({ ...base, auction: auction({ endsAt: at(10) }), amount: 1_000_000 })
    expect(r).toEqual({ ok: true, endsAt: at(120), updatesPrice: true })
  })
  it('timed auction late bid keeps endsAt', () => {
    const r = checkBid({ ...base, auction: auction({ type: 'timed', endsAt: at(10) }), amount: 1_000_000 })
    expect(r).toEqual({ ok: true, endsAt: at(10), updatesPrice: true })
  })
  it('sealed: one bid per participant, hidden price, no extension', () => {
    const a = auction({ type: 'sealed', endsAt: at(10), bidCount: 4 })
    expect(checkBid({ ...base, auction: a, amount: 1_000_000 })).toEqual({ ok: true, endsAt: at(10), updatesPrice: false })
    expect(checkBid({ ...base, auction: a, amount: 9_000_000, userHasBid: true })).toMatchObject({ reason: 'sealed_already_bid' })
    expect(checkBid({ ...base, auction: a, amount: 999_999 })).toMatchObject({ reason: 'too_low' })
  })
  it('sealed allows bidding even if the same user would be "leader"', () => {
    const a = auction({ type: 'sealed' })
    expect(checkBid({ ...base, auction: a, amount: 1_000_000, leaderUserId: 'u1' }).ok).toBe(true)
  })
})

describe('pickWinner', () => {
  const b = (id: string, amount: number, sec: number) => ({ id, userId: `u${id}`, amount, createdAt: at(sec) })
  it('returns null without bids', () => expect(pickWinner([])).toBeNull())
  it('highest amount wins', () => expect(pickWinner([b('1', 10, 0), b('2', 30, 5), b('3', 20, 9)])?.id).toBe('2'))
  it('tie goes to the earliest bid', () => expect(pickWinner([b('1', 30, 7), b('2', 30, 3), b('3', 30, 5)])?.id).toBe('2'))
})

describe('validateAuctionDraft', () => {
  const ok = {
    startingPrice: 1_000_000,
    minIncrement: 10_000,
    depositAmount: 100_000,
    participationFee: 0,
    startsAt: at(600),
    endsAt: at(600 + 3600),
    antiSnipingSeconds: 120,
  }
  it('accepts a valid draft', () => expect(validateAuctionDraft(ok, T0)).toEqual({}))
  it('requires start at least 5 minutes ahead', () => {
    expect(validateAuctionDraft({ ...ok, startsAt: at(299) }, T0)).toHaveProperty('startsAt')
    expect(validateAuctionDraft({ ...ok, startsAt: at(300) }, T0)).not.toHaveProperty('startsAt')
  })
  it('requires end after start with min/max duration', () => {
    expect(validateAuctionDraft({ ...ok, endsAt: at(600) }, T0)).toHaveProperty('endsAt')
    expect(validateAuctionDraft({ ...ok, endsAt: at(600 + 31 * 86400) }, T0)).toHaveProperty('endsAt')
  })
  it('caps deposit at 50% of the starting price', () => {
    expect(validateAuctionDraft({ ...ok, depositAmount: 500_000 }, T0)).not.toHaveProperty('depositAmount')
    expect(validateAuctionDraft({ ...ok, depositAmount: 500_001 }, T0)).toHaveProperty('depositAmount')
    expect(validateAuctionDraft({ ...ok, depositAmount: 0 }, T0)).toHaveProperty('depositAmount')
  })
  it('validates increment, fee and anti-sniping', () => {
    const e = validateAuctionDraft({ ...ok, minIncrement: 0, participationFee: 200_000, antiSnipingSeconds: 5000 }, T0)
    expect(Object.keys(e).sort()).toEqual(['antiSnipingSeconds', 'minIncrement', 'participationFee'])
    expect(validateAuctionDraft({ ...ok, minIncrement: 2_000_000 }, T0)).toHaveProperty('minIncrement')
  })
  it('rejects invalid dates', () => {
    expect(validateAuctionDraft({ ...ok, startsAt: new Date('x') }, T0)).toHaveProperty('startsAt')
  })
})

describe('Tashkent time conversion', () => {
  it('converts local input to UTC (+5)', () => expect(tashkentLocalToUtc('2026-12-25T10:00')?.toISOString()).toBe('2026-12-25T05:00:00.000Z'))
  it('round-trips', () => expect(utcToTashkentLocal(new Date('2026-12-25T05:00:00Z'))).toBe('2026-12-25T10:00'))
  it('crosses midnight', () => expect(tashkentLocalToUtc('2026-01-01T02:30')?.toISOString()).toBe('2025-12-31T21:30:00.000Z'))
  it.each(['', '2026-02-31T10:00', '2026-12-25 10:00', '2026-12-25T24:00', 'abc'])('rejects %j', (v) => expect(tashkentLocalToUtc(v)).toBeNull())
})

describe('misc helpers', () => {
  it('payment due in 7 days', () => expect(paymentDueAt(T0)).toEqual(at(7 * 86400)))
  it('remaining splits time and clamps at zero', () => {
    expect(remaining(90_061_000)).toEqual({ days: 1, hours: 1, minutes: 1, seconds: 1, done: false })
    expect(remaining(-5)).toMatchObject({ done: true, seconds: 0 })
  })
  it('uplift percent', () => {
    expect(upliftPercent(1_250_000, 1_000_000)).toBe(25)
    expect(upliftPercent(5, 0)).toBe(0)
  })
  it('channel name is identifier-safe', () => {
    expect(auctionChannel('0F8FAD5B-D9CB-469F-A165-70867728950E')).toBe('auction_0f8fad5bd9cb469fa16570867728950e')
    expect(() => auctionChannel('x"; drop table')).toThrow()
  })
})

describe('CSV', () => {
  it.each([
    ['=SUM(A1)', "'=SUM(A1)"],
    ['+1', "'+1"],
    ['-cmd', "'-cmd"],
    ['@x', "'@x"],
    ['a,b', '"a,b"'],
    ['say "hi"', '"say ""hi"""'],
    ['=1,2', `"'=1,2"`],
  ])('escapes %j', (input, out) => expect(csvCell(input)).toBe(out))
  it('leaves numbers and nulls alone', () => {
    expect(csvCell(-5)).toBe('-5')
    expect(csvCell(null)).toBe('')
    expect(csvRow(['a', 1, null])).toBe('a,1,')
  })
})
