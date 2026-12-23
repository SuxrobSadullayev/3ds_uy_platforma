import 'server-only'

/** Periodic job (see docs/CONVENTIONS.md). Replaced by the investor module. */
export async function runWatchlist(): Promise<{ processed: number }> {
  return { processed: 0 }
}
