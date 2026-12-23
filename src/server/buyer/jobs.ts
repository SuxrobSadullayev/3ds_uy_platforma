import 'server-only'

/** Periodic job (see docs/CONVENTIONS.md). Replaced by the buyer module. */
export async function notifySavedSearches(): Promise<{ processed: number }> {
  return { processed: 0 }
}
