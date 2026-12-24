'use client'

import { useEffect, useRef, useState } from 'react'
import { remaining } from '@/lib/auction/rules'
import { cn } from '@/lib/cn'
import { fmt } from '@/lib/format'
import { useI18n } from '@/lib/i18n/client'

const pad = (n: number) => String(n).padStart(2, '0')

/**
 * Live countdown to `target`. `offsetMs` = server clock − client clock, so every viewer counts down
 * to the same server instant even when their device clock is wrong.
 */
export function Countdown({ target, offsetMs, className, onDone }: { target: string; offsetMs: number; className?: string; onDone?: () => void }) {
  const { t } = useI18n()
  const targetMs = Date.parse(target)
  const [now, setNow] = useState<number | null>(null)
  useEffect(() => {
    const tick = () => setNow(Date.now() + offsetMs)
    tick()
    const id = setInterval(tick, 1000)
    return () => clearInterval(id)
  }, [offsetMs])
  const r = remaining(now === null ? Number.POSITIVE_INFINITY : targetMs - now)
  const firedFor = useRef<string | null>(null)
  useEffect(() => {
    if (now === null || !r.done || firedFor.current === target) return
    firedFor.current = target
    onDone?.()
  }, [now, r.done, onDone, target])
  // Before hydration the time is unknown; render a stable placeholder to avoid a mismatch.
  if (now === null) return <span className={cn('tabular-nums', className)}>--:--:--</span>
  if (r.done) return <span className={cn('tabular-nums', className)}>{t.auction.countdown.done}</span>
  const label = fmt(t.auction.countdown.label, { d: r.days, h: r.hours, m: r.minutes, s: r.seconds })
  return (
    <span role="timer" aria-label={label} className={cn('tabular-nums', className)}>
      <span aria-hidden>
        {r.days > 0 ? `${r.days}${t.auction.countdown.d} ` : ''}
        {pad(r.hours)}:{pad(r.minutes)}:{pad(r.seconds)}
      </span>
    </span>
  )
}

/** Clock offset from a server timestamp rendered into the page (latency makes it a few ms early: fine). */
export function useServerOffset(serverNow: string): number {
  // Initializer runs on the client during hydration; the rendered markup never depends on it before mount.
  const [offset] = useState(() => Date.parse(serverNow) - Date.now())
  return offset
}
