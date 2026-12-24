import 'server-only'
import { sql } from 'drizzle-orm'
import type { Tx } from '@/lib/db'
import { auctionChannel } from '@/lib/auction/rules'
import type { AuctionEvent } from '@/lib/auction/types'

/**
 * Publishes an event on the auction's channel. NOTIFY inside a transaction is delivered only
 * when it commits, so listeners never see a bid or state change that was rolled back.
 */
export async function emitAuctionEvent(tx: Tx, auctionId: string, event: AuctionEvent): Promise<void> {
  await tx.execute(sql`select pg_notify(${auctionChannel(auctionId)}, ${JSON.stringify(event)})`)
}
