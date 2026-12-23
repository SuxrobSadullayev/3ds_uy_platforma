import 'server-only'

/** Periodic job (see docs/CONVENTIONS.md). Replaced by the auctions module. */
export async function tickAuctions(): Promise<{ processed: number }> {
  return { processed: 0 }
}
