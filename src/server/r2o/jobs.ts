import 'server-only'

/** Periodic job (see docs/CONVENTIONS.md). Replaced by the r2o module. */
export async function markOverdueInstallments(): Promise<{ processed: number }> {
  return { processed: 0 }
}
