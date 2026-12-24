'use client'

import { Monitor } from 'lucide-react'
import { useRouter } from 'next/navigation'
import { useState, useTransition } from 'react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { fmt, formatDateTime } from '@/lib/format'
import { useI18n } from '@/lib/i18n/client'
import { revokeOtherSessions, revokeSession } from '@/server/profile/actions'

export type SessionView = { handle: string; browser: string; os: string; ip: string | null; createdAt: string; current: boolean }

export function SessionList({ sessions }: { sessions: SessionView[] }) {
  const { t, locale } = useI18n()
  const s = t.profile.security
  const router = useRouter()
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null)
  const [pending, start] = useTransition()
  const others = sessions.filter((x) => !x.current).length

  const run = (fn: () => Promise<{ ok: true; text: string } | { ok: false; text: string }>) =>
    start(async () => {
      const res = await fn()
      setMessage(res)
      if (res.ok) router.refresh()
    })

  return (
    <div className="flex flex-col gap-3">
      <ul className="flex flex-col divide-y divide-border rounded-lg border border-border">
        {sessions.map((x) => (
          <li key={x.handle} className="flex flex-col gap-2 px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-3">
              <Monitor className="mt-0.5 size-5 shrink-0 text-muted" aria-hidden />
              <div className="text-sm">
                <p className="font-medium">
                  {x.browser === '—' && x.os === '—' ? s.unknown : `${x.browser} · ${x.os}`}{' '}
                  {x.current ? <Badge tone="success">{s.current}</Badge> : null}
                </p>
                <p className="text-muted">
                  {s.ip}: {x.ip ?? s.unknown} · {s.started}: <time dateTime={x.createdAt} suppressHydrationWarning>{formatDateTime(x.createdAt, locale)}</time>
                </p>
              </div>
            </div>
            {!x.current ? (
              <Button
                size="sm"
                variant="outline"
                disabled={pending}
                onClick={() =>
                  run(async () => {
                    const res = await revokeSession({ handle: x.handle })
                    return res.ok ? { ok: true, text: s.revokedOne } : { ok: false, text: res.error }
                  })
                }
              >
                {s.revoke}
              </Button>
            ) : null}
          </li>
        ))}
      </ul>
      {others > 0 ? (
        <div>
          <Button
            variant="danger"
            size="sm"
            disabled={pending}
            aria-busy={pending}
            onClick={() => {
              if (!window.confirm(s.confirmRevokeAll)) return
              run(async () => {
                const res = await revokeOtherSessions({})
                return res.ok ? { ok: true, text: fmt(s.revokedAll, { n: res.data.count }) } : { ok: false, text: res.error }
              })
            }}
          >
            {s.revokeAll}
          </Button>
        </div>
      ) : null}
      <p aria-live="polite" className={message?.ok === false ? 'text-sm text-danger' : 'text-sm text-success'}>
        {message?.text}
      </p>
    </div>
  )
}
