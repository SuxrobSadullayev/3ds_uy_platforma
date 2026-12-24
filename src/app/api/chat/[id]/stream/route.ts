import { NextResponse, type NextRequest } from 'next/server'
import { AuthError, requireUser } from '@/lib/auth/rbac'
import { rateLimit } from '@/lib/rate-limit'
import { getParticipantConversation, messagesSince } from '@/server/chat/queries'
import { chatHub } from '@/server/chat/realtime'

export const dynamic = 'force-dynamic'
export const runtime = 'nodejs'

const HEARTBEAT_MS = 25_000
/** Streams are recycled so a revoked session or lost participation stops receiving within this window. */
const MAX_LIFETIME_MS = 30 * 60_000
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

function parseCursor(v: string | null): Date | null {
  if (!v) return null
  const d = new Date(v)
  return Number.isNaN(d.getTime()) ? null : d
}

/**
 * Server-Sent Events for one conversation (participants only).
 * Events: `message` (ChatMessage JSON, id = createdAt ISO for Last-Event-ID resume), `read`.
 */
export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  let userId: string
  try {
    userId = (await requireUser()).id
  } catch (err) {
    if (err instanceof AuthError) return new NextResponse(null, { status: err.code === 'UNAUTHENTICATED' ? 401 : 403 })
    throw err
  }
  const { id } = await params
  if (!UUID_RE.test(id)) return new NextResponse(null, { status: 404 })
  if (!(await rateLimit(`chat-stream:${userId}`, 60, 60))) return new NextResponse(null, { status: 429 })
  const conv = await getParticipantConversation(userId, id)
  if (!conv) return new NextResponse(null, { status: 404 })

  let cursor = parseCursor(req.headers.get('last-event-id')) ?? parseCursor(req.nextUrl.searchParams.get('after')) ?? new Date()
  const sent = new Set<string>()
  const encoder = new TextEncoder()
  let cleanup: () => void = () => undefined

  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      let closed = false
      let unsubscribe: (() => void) | null = null
      let flushing: Promise<void> = Promise.resolve()
      const write = (chunk: string) => {
        if (closed) return
        try {
          controller.enqueue(encoder.encode(chunk))
        } catch {
          close()
        }
      }
      const close = () => {
        if (closed) return
        closed = true
        clearInterval(heartbeat)
        clearTimeout(lifetime)
        unsubscribe?.()
        req.signal.removeEventListener('abort', close)
        try {
          controller.close()
        } catch {
          // already closed by the runtime
        }
      }
      cleanup = close

      // Serialized so concurrent notifications never send a message twice or out of order.
      const flush = () => {
        flushing = flushing
          .then(async () => {
            if (closed) return
            const rows = await messagesSince(id, cursor)
            for (const m of rows) {
              if (sent.has(m.id)) continue
              sent.add(m.id)
              write(`id: ${m.createdAt}\nevent: message\ndata: ${JSON.stringify(m)}\n\n`)
              cursor = new Date(m.createdAt)
            }
          })
          .catch((err: unknown) => console.error('[chat-stream] flush failed', err))
      }

      const heartbeat = setInterval(() => write(': ping\n\n'), HEARTBEAT_MS)
      const lifetime = setTimeout(close, MAX_LIFETIME_MS)
      req.signal.addEventListener('abort', close)

      write('retry: 3000\n\n')
      try {
        unsubscribe = await chatHub().subscribe(id, (signal) => {
          if (signal.kind === 'read') write(`event: read\ndata: ${JSON.stringify({ readerId: signal.readerId, at: new Date().toISOString() })}\n\n`)
          else flush()
        })
        if (closed) unsubscribe()
      } catch (err) {
        console.error('[chat-stream] subscribe failed', err)
        close()
        return
      }
      // catch up on anything sent between page render (or last event) and subscribing
      flush()
    },
    cancel() {
      cleanup()
    },
  })

  return new NextResponse(stream, {
    headers: {
      'Content-Type': 'text/event-stream; charset=utf-8',
      'Cache-Control': 'no-cache, no-transform',
      Connection: 'keep-alive',
      'X-Accel-Buffering': 'no',
    },
  })
}
