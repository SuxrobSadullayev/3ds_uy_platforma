'use client'

import { Building2 } from 'lucide-react'
import { useEffect, useState } from 'react'

type Saved = { path: string; title: string }

const CACHE_PREFIX = 'mulk-property-' // must match public/sw.js
const SUFFIX = / · 3D MULK$/

/** Lists property pages the service worker cached, so they can be opened without internet. */
export function OfflineSavedList({ title, empty }: { title: string; empty: string }) {
  const [items, setItems] = useState<Saved[] | null>(null)

  useEffect(() => {
    let cancelled = false
    async function load(): Promise<Saved[]> {
      if (!('caches' in window)) return []
      const names = (await caches.keys()).filter((n) => n.startsWith(CACHE_PREFIX))
      const out: Saved[] = []
      for (const name of names) {
        const cache = await caches.open(name)
        for (const req of [...(await cache.keys())].reverse()) {
          const res = await cache.match(req)
          if (!res) continue
          const doc = new DOMParser().parseFromString(await res.text(), 'text/html')
          const path = new URL(req.url).pathname
          if (!out.some((o) => o.path === path)) out.push({ path, title: (doc.title || path).replace(SUFFIX, '') })
        }
      }
      return out
    }
    load()
      .then((list) => !cancelled && setItems(list))
      .catch(() => !cancelled && setItems([]))
    return () => {
      cancelled = true
    }
  }, [])

  if (items === null) return null
  return (
    <section aria-labelledby="offline-saved" className="mt-10 text-left">
      <h2 id="offline-saved" className="text-lg font-semibold">
        {title}
      </h2>
      {items.length === 0 ? (
        <p className="mt-2 text-sm text-muted">{empty}</p>
      ) : (
        <ul className="mt-3 divide-y divide-border rounded-card border border-border bg-surface">
          {items.map((it) => (
            <li key={it.path}>
              {/* plain <a>: a full navigation lets the service worker answer from its cache */}
              <a href={it.path} className="flex items-center gap-3 px-4 py-3 hover:bg-surface-2">
                <Building2 className="size-5 shrink-0 text-brand-600 dark:text-brand-200" aria-hidden />
                <span className="truncate">{it.title}</span>
              </a>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
