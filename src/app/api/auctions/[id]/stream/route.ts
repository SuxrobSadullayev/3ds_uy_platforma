import { NextResponse } from 'next/server'
import { clientInfo, getCurrentUser } from '@/lib/auth/session'
import { rateLimit } from '@/lib/rate-limit'
import { uuid } from '@/lib/validation/common'
import type { AuctionEvent, AuctionSnapshot } from '@/lib/auction/types'
import { canView, getAuction, getAuctionSnapshot } from '@/server/auctions/queries'
import { auctionHub } from '@/server/auctions/realtime'

export const dynamic = 'force-dynamic'
export const runtime = 'nodejs'

const HEARTBEAT_MS = 25_000
/** setTimeout cannot wait longer than ~24.8 days; re-arm hourly instead. */
const MAX_TIMER_MS = 3_600_000
const FINAL: AuctionSnapshot['status'][] = ['ended', 'finalized', 'cancelled']

/**
 * Server-Sent Events: `snapshot` on connect and after every state change, `bid` per new bid,
 * `end` once the auction is over (the client then closes instead of reconnecting).
 */
export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  if (!uuid.safeParse(id).success) return NextResponse.json({ error: 'not_found' }, { status: 404 })
  const { ip } = await clientInfo()
  if (!(await rateLimit(`auction-sse:${ip ?? 'unknown'}`, 60, 60))) return NextResponse.json({ error: 'rate_limited' }, { status: 429 })
  const initial = await getAuction(id)
  if (!initial || !canView(initial, await getCurrentUser())) return NextResponse.json({ error: 'not_found' }, { status: 404 })

  const encoder = new TextEncoder()
  let close = () => {}
  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      let closed = false
      let unsubscribe: (() => void) | null = null
      let timer: ReturnType<typeof setTimeout> | undefined
      let heartbeat: ReturnType<typeof setInterval> | undefined

      const write = (chunk: string) => {
        if (closed) return
        try {
          controller.enqueue(encoder.encode(chunk))
        } catch {
          close()
        }
      }
      const send = (event: string, data: unknown) => write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`)
      close = () => {
        if (closed) return
        closed = true
        clearTimeout(timer)
        clearInterval(heartbeat)
        unsubscribe?.()
        try {
          controller.close()
        } catch {
          // already closed by the client
        }
      }
      req.signal.addEventListener('abort', () => close())

      // Wake up at the next time-driven transition so the state flips even without the cron job.
      const arm = (status: AuctionSnapshot['status'], startsAt: string, endsAt: string) => {
        clearTimeout(timer)
        const target = status === 'scheduled' ? startsAt : status === 'live' ? endsAt : null
        if (!target) return
        const delay = Math.min(Math.max(0, Date.parse(target) - Date.now()) + 500, MAX_TIMER_MS)
        timer = setTimeout(() => void sendSnapshot(), delay)
      }

      const sendSnapshot = async () => {
        if (closed) return
        try {
          const fresh = await getAuction(id) // applies due transitions (start / end + winner)
          if (!fresh) return close()
          const snap = await getAuctionSnapshot(fresh)
          send('snapshot', snap)
          if (FINAL.includes(snap.status)) {
            send('end', { status: snap.status })
            return close()
          }
          arm(snap.status, snap.startsAt, snap.endsAt)
        } catch (err) {
          console.error('[auction-sse] snapshot failed', err)
          close()
        }
      }

      try {
        // Subscribe before the first snapshot so no bid falls between the two.
        unsubscribe = await auctionHub().subscribe(id, (payload) => {
          if (payload === null) return void sendSnapshot() // listener reconnected: resync
          let ev: AuctionEvent
          try {
            ev = JSON.parse(payload) as AuctionEvent
          } catch {
            return
          }
          if (ev.t === 'bid') {
            send('bid', ev)
            arm('live', '', ev.endsAt)
          } else {
            void sendSnapshot()
          }
        })
      } catch (err) {
        console.error('[auction-sse] subscribe failed', err)
        close()
        return
      }
      if (closed) return unsubscribe()
      write('retry: 3000\n\n')
      await sendSnapshot()
      if (!closed) heartbeat = setInterval(() => write(': ping\n\n'), HEARTBEAT_MS)
    },
    cancel() {
      close()
    },
  })

  return new Response(stream, {
    headers: {
      'Content-Type': 'text/event-stream; charset=utf-8',
      'Cache-Control': 'no-cache, no-transform',
      Connection: 'keep-alive',
      'X-Accel-Buffering': 'no',
    },
  })
}
