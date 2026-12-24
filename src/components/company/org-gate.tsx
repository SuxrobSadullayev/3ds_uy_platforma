import { Clock, ShieldOff } from 'lucide-react'
import type { Dictionary } from '@/lib/i18n/dictionaries'

/** Explains why the company cannot create or publish listings (organization missing / pending / blocked). */
export function OrgGate({ status, t }: { status: 'missing' | 'pending' | 'blocked'; t: Dictionary['company']['org'] }) {
  const [title, text] =
    status === 'pending' ? [t.pendingTitle, t.pendingText] : status === 'blocked' ? [t.blockedTitle, t.blockedText] : [t.missingTitle, t.missingText]
  const Icon = status === 'pending' ? Clock : ShieldOff
  return (
    <div
      role="status"
      className="mb-6 flex gap-3 rounded-card border border-amber-300 bg-amber-50 p-4 text-amber-900 dark:border-amber-800 dark:bg-amber-950 dark:text-amber-100"
    >
      <Icon className="mt-0.5 size-5 shrink-0" aria-hidden />
      <div>
        <p className="font-semibold">{title}</p>
        <p className="mt-1 text-sm">{text}</p>
      </div>
    </div>
  )
}
