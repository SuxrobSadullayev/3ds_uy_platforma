'use client'

import { Clock, Gavel, Trophy, Users, Wifi, WifiOff } from 'lucide-react'
import { useCallback, useEffect, useRef, useState } from 'react'
import type { AuctionEvent, AuctionSnapshot } from '@/lib/auction/types'
import { fmt, formatDateTime, formatMoney } from '@/lib/format'
import { useI18n } from '@/lib/i18n/client'
import { BidPanel } from './bid-panel'
import { Countdown } from './countdown'
import { AuctionStatusBadge } from './status-badge'

export type LiveViewer = {
  /** registered with a paid deposit and allowed to bid */
  canBid: boolean
  alias: string | null
  /** own sealed bid amount, if already placed */
  myBid: number | null
}

type BidEvent = Extract<AuctionEvent, { t: 'bid' }>

const POLL_MS = 5000

/** Real-time auction state: SSE stream with polling fallback, synced countdown, feed and bid panel. */
export function LiveAuction({ initial, viewer }: { initial: AuctionSnapshot; viewer: LiveViewer }) {
  const { t, locale } = useI18n()
  const [snap, setSnap] = useState(initial)
  const [offset, setOffset] = useState(() => Date.parse(initial.serverNow) - Date.now())
  const [connected, setConnected] = useState(true)
  const [ended, setEnded] = useState(false)
  const [extended, setExtended] = useState(false)
  const [announce, setAnnounce] = useState('')
  const extendedTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  const id = initial.id

  const applySnapshot = useCallback((s: AuctionSnapshot) => {
    setSnap(s)
    setOffset(Date.parse(s.serverNow) - Date.now())
  }, [])

  const endsAtRef = useRef(initial.endsAt)
  useEffect(() => {
    endsAtRef.current = snap.endsAt
  }, [snap.endsAt])

  const applyBid = useCallback(
    (ev: Pick<BidEvent, 'currentPrice' | 'bidCount' | 'endsAt' | 'minNextBid'> & { bid?: BidEvent['bid'] }) => {
      if (Date.parse(ev.endsAt) > Date.parse(endsAtRef.current)) {
        endsAtRef.current = ev.endsAt
        setExtended(true)
        clearTimeout(extendedTimer.current)
        extendedTimer.current = setTimeout(() => setExtended(false), 8000)
      }
      setSnap((s) => {
        if (ev.bidCount < s.bidCount || (ev.bid && s.bids.some((b) => b.id === ev.bid?.id))) return s
        return {
          ...s,
          currentPrice: ev.currentPrice,
          bidCount: ev.bidCount,
          endsAt: ev.endsAt,
          minNextBid: ev.minNextBid,
          bids: ev.bid ? [ev.bid, ...s.bids].slice(0, 20) : s.bids,
        }
      })
      if (ev.bid) {
        setAnnounce(
          fmt(t.auction.live.announce, {
            amount: ev.bid.amount === null ? t.auction.live.hiddenAmount : formatMoney(ev.bid.amount, locale),
            alias: ev.bid.alias,
          }),
        )
      }
    },
    [t, locale],
  )

  const refresh = useCallback(async () => {
    try {
      const res = await fetch(`/api/auctions/${id}`, { cache: 'no-store' })
      if (res.ok) applySnapshot((await res.json()) as AuctionSnapshot)
    } catch {
      // network down: the next poll or the SSE reconnect will catch up
    }
  }, [id, applySnapshot])

  useEffect(() => {
    if (ended) return
    const es = new EventSource(`/api/auctions/${id}/stream`)
    let poll: ReturnType<typeof setInterval> | undefined
    const stopPolling = () => {
      clearInterval(poll)
      poll = undefined
    }
    es.onopen = () => {
      setConnected(true)
      stopPolling()
    }
    es.onerror = () => {
      setConnected(false)
      poll ??= setInterval(() => void refresh(), POLL_MS)
    }
    es.addEventListener('snapshot', (e) => applySnapshot(JSON.parse((e as MessageEvent<string>).data) as AuctionSnapshot))
    es.addEventListener('bid', (e) => applyBid(JSON.parse((e as MessageEvent<string>).data) as BidEvent))
    es.addEventListener('end', () => {
      es.close()
      stopPolling()
      setConnected(true)
      setEnded(true)
    })
    return () => {
      es.close()
      stopPolling()
    }
  }, [id, ended, applySnapshot, applyBid, refresh])

  useEffect(() => () => clearTimeout(extendedTimer.current), [])

  // Local timer hit zero: ask the server shortly after (it settles the transition).
  const onTimerDone = useCallback(() => {
    setTimeout(() => void refresh(), 1500)
  }, [refresh])

  const sealedRunning = snap.type === 'sealed' && (snap.status === 'live' || snap.status === 'scheduled')
  const isOver = snap.status === 'ended' || snap.status === 'finalized' || snap.status === 'cancelled'
  const leading = !sealedRunning && snap.status === 'live' && viewer.alias !== null && snap.bids[0]?.alias === viewer.alias

  return (
    <section aria-labelledby="live-title" className="rounded-card border border-border bg-surface shadow-sm">
      <div className="flex items-center justify-between gap-3 border-b border-border px-5 py-3">
        <h2 id="live-title" className="flex items-center gap-2 font-semibold">
          <Gavel className="size-5 text-brand-600 dark:text-brand-200" aria-hidden />
          <AuctionStatusBadge status={snap.status} />
        </h2>
        {!isOver ? (
          <span className="flex items-center gap-1.5 text-xs text-muted" role="status">
            {connected ? <Wifi className="size-4 text-success" aria-hidden /> : <WifiOff className="size-4 text-warning" aria-hidden />}
            {connected ? t.auction.live.connected : t.auction.live.reconnecting}
          </span>
        ) : null}
      </div>

      <div className="space-y-5 p-5">
        {snap.status === 'live' || snap.status === 'scheduled' ? (
          <div>
            <p className="flex items-center gap-1.5 text-sm text-muted">
              <Clock className="size-4" aria-hidden />
              {snap.status === 'live' ? t.auction.live.endsIn : t.auction.live.startsIn}
            </p>
            <Countdown
              target={snap.status === 'live' ? snap.endsAt : snap.startsAt}
              offsetMs={offset}
              onDone={onTimerDone}
              className="text-3xl font-bold tracking-tight sm:text-4xl"
            />
            {extended ? (
              <p role="status" className="mt-1 text-sm font-medium text-warning">
                {t.auction.live.extended}
              </p>
            ) : null}
          </div>
        ) : null}

        <div>
          <p className="text-sm text-muted">{sealedRunning ? t.auction.live.sealedPrice : snap.bidCount > 0 ? t.auction.live.currentPrice : t.auction.live.startingPrice}</p>
          {sealedRunning || snap.currentPrice === null ? (
            <p className="text-sm text-muted">{t.auction.live.sealedPriceHint}</p>
          ) : (
            <p className="text-3xl font-bold tabular-nums text-brand-700 dark:text-brand-200">{formatMoney(snap.currentPrice, locale)}</p>
          )}
          {snap.status === 'live' && !sealedRunning ? (
            <p className="mt-1 text-sm text-muted tabular-nums">
              {t.auction.live.minNextBid}: <span className="font-medium text-fg">{formatMoney(snap.minNextBid, locale)}</span>
            </p>
          ) : null}
          {leading ? <p className="mt-2 text-sm font-medium text-success">{t.auction.bid.leading}</p> : null}
        </div>

        <dl className="grid grid-cols-2 gap-3 text-sm">
          <div className="rounded-lg bg-surface-2 px-3 py-2">
            <dt className="flex items-center gap-1.5 text-muted">
              <Gavel className="size-4" aria-hidden />
              {t.auction.live.bids}
            </dt>
            <dd className="text-lg font-semibold tabular-nums">{snap.bidCount}</dd>
          </div>
          <div className="rounded-lg bg-surface-2 px-3 py-2">
            <dt className="flex items-center gap-1.5 text-muted">
              <Users className="size-4" aria-hidden />
              {t.auction.live.participants}
            </dt>
            <dd className="text-lg font-semibold tabular-nums">{snap.participantCount}</dd>
          </div>
        </dl>

        {isOver ? <Result snap={snap} viewerAlias={viewer.alias} /> : null}

        {snap.status === 'live' && viewer.canBid ? (
          <BidPanel
            auctionId={snap.id}
            type={snap.type}
            minBid={snap.minNextBid}
            increment={snap.minIncrement}
            myBid={viewer.myBid}
            leading={leading}
            onPlaced={(r) => applyBid(r)}
          />
        ) : snap.status === 'scheduled' && viewer.canBid ? (
          <p className="rounded-lg bg-surface-2 px-3 py-2 text-sm text-muted">{t.auction.bid.notStarted}</p>
        ) : null}

        <div>
          <h3 className="mb-2 text-sm font-semibold">{t.auction.live.history}</h3>
          <p className="sr-only" aria-live="polite" aria-atomic="true">
            {announce}
          </p>
          {snap.bids.length === 0 ? (
            <p className="text-sm text-muted">{t.auction.live.noBids}</p>
          ) : (
            <ol className="max-h-80 divide-y divide-border overflow-y-auto rounded-lg border border-border" aria-label={t.auction.live.history}>
              {snap.bids.map((b, i) => {
                const mine = viewer.alias !== null && b.alias === viewer.alias
                return (
                  <li key={b.id} className={`flex items-center justify-between gap-3 px-3 py-2 text-sm ${i === 0 && !sealedRunning ? 'bg-accent-50 dark:bg-accent-700/20' : ''}`}>
                    <span className="min-w-0">
                      <span className="font-medium">{b.alias}</span>
                      {mine ? <span className="text-muted"> ({t.auction.live.you})</span> : null}
                      <span className="block text-xs text-muted">{formatDateTime(b.createdAt, locale)}</span>
                    </span>
                    <span className="shrink-0 font-semibold tabular-nums">{b.amount === null ? t.auction.live.hiddenAmount : formatMoney(b.amount, locale)}</span>
                  </li>
                )
              })}
            </ol>
          )}
        </div>
      </div>
    </section>
  )
}

function Result({ snap, viewerAlias }: { snap: AuctionSnapshot; viewerAlias: string | null }) {
  const { t, locale } = useI18n()
  if (snap.status === 'cancelled') return <p className="rounded-lg bg-surface-2 px-3 py-2 text-sm">{t.auction.live.cancelled}</p>
  if (!snap.winner) {
    return <p className="rounded-lg bg-surface-2 px-3 py-2 text-sm">{snap.bidCount > 0 ? t.auction.live.waitingResult : t.auction.live.noWinner}</p>
  }
  const won = viewerAlias !== null && snap.winner.alias === viewerAlias
  return (
    <div role="status" className="rounded-lg border border-accent-500/40 bg-accent-50 px-4 py-3 text-sm dark:bg-accent-700/20">
      <p className="flex items-center gap-2 font-semibold">
        <Trophy className="size-5 text-accent-600" aria-hidden />
        {won ? t.auction.live.youWon : t.auction.live.ended}
      </p>
      <dl className="mt-2 grid grid-cols-2 gap-2">
        <div>
          <dt className="text-muted">{t.auction.live.winner}</dt>
          <dd className="font-medium">{snap.winner.alias}</dd>
        </div>
        <div>
          <dt className="text-muted">{t.auction.live.winningBid}</dt>
          <dd className="font-semibold tabular-nums">{formatMoney(snap.winner.amount, locale)}</dd>
        </div>
      </dl>
      {won && snap.paymentDueAt ? <p className="mt-2">{fmt(t.auction.live.paymentDue, { date: formatDateTime(snap.paymentDueAt, locale) })}</p> : null}
      {snap.status === 'finalized' ? <p className="mt-2 text-muted">{t.auction.live.finalized}</p> : null}
    </div>
  )
}
