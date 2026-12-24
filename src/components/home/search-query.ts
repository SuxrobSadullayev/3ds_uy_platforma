const KEYS = ['dealType', 'type', 'region', 'priceMax', 'rooms'] as const

/**
 * Turns the home search form into the catalog query string ("?dealType=sale&type=apartment"),
 * using the catalog's param names (src/lib/catalog/filters.ts). Empty fields are dropped and the
 * price accepts "900 000 000" style input. The catalog re-validates every value.
 */
export function buildSearchQuery(fd: FormData): string {
  const sp = new URLSearchParams()
  for (const key of KEYS) {
    const raw = fd.get(key)
    if (typeof raw !== 'string') continue
    const value = key === 'priceMax' ? raw.replace(/\D/g, '').replace(/^0+/, '') : raw.trim()
    if (value) sp.set(key, value)
  }
  const qs = sp.toString()
  return qs ? `?${qs}` : ''
}
