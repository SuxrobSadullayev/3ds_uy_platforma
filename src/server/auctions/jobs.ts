import 'server-only'
import { advanceAuction, dueAuctionIds } from './lifecycle'

/**
 * Periodic job (see docs/CONVENTIONS.md): starts scheduled auctions and ends live ones whose time passed
 * (winner, payment deadline, deposit release, notifications). Idempotent; reads trigger the same lazily.
 */
export async function tickAuctions(): Promise<{ processed: number }> {
  let processed = 0
  for (const id of await dueAuctionIds()) {
    try {
      await advanceAuction(id)
      processed++
    } catch (err) {
      console.error('[auctions] tick failed for', id, err)
    }
  }
  return { processed }
}
