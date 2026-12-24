import { WifiOff } from 'lucide-react'
import type { Metadata } from 'next'
import { OfflineSavedList } from '@/components/pwa/offline-saved-list'
import { RetryButton } from '@/components/pwa/retry-button'
import { getT } from '@/lib/i18n/server'

export async function generateMetadata(): Promise<Metadata> {
  const t = await getT()
  return { title: t.home.offline.title, robots: { index: false, follow: false } }
}

/** Fallback page the service worker serves when a navigation fails without internet. */
export default async function OfflinePage() {
  const t = await getT()
  const o = t.home.offline
  return (
    <div className="mx-auto max-w-xl px-4 py-16 text-center">
      <span className="mx-auto flex size-16 items-center justify-center rounded-full bg-surface-2 text-muted">
        <WifiOff className="size-8" aria-hidden />
      </span>
      <h1 className="mt-6 text-2xl font-bold">{o.title}</h1>
      <p className="mt-2 text-muted">{o.text}</p>
      <div className="mt-6 flex justify-center">
        <RetryButton label={o.retry} />
      </div>
      <OfflineSavedList title={o.saved} empty={o.savedEmpty} />
    </div>
  )
}
