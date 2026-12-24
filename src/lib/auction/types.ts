import type { AuctionStatus, AuctionType } from './rules'

/** Public feed entry: never carries real names; amount is null while a sealed auction runs. */
export type PublicBid = { id: string; alias: string; amount: number | null; createdAt: string }

/** Public live state of an auction (GET /api/auctions/[id] and the SSE `snapshot` event). */
export type AuctionSnapshot = {
  id: string
  type: AuctionType
  status: AuctionStatus
  startingPrice: number
  minIncrement: number
  /** null while a sealed auction is running */
  currentPrice: number | null
  minNextBid: number
  bidCount: number
  participantCount: number
  startsAt: string
  endsAt: string
  serverNow: string
  bids: PublicBid[]
  winner: { alias: string; amount: number } | null
  paymentDueAt: string | null
}

/** Payloads published with pg_notify on the auction channel. */
export type AuctionEvent =
  | { t: 'bid'; bid: PublicBid; currentPrice: number | null; bidCount: number; endsAt: string; minNextBid: number }
  | { t: 'state'; status: AuctionStatus }
  | { t: 'participants' }
