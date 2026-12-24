import 'server-only'
import { Client } from 'pg'
import { sql } from 'drizzle-orm'
import { getDb, type Tx } from '@/lib/db'
import { env } from '@/lib/env'

/** Postgres channel of a conversation: `chat_<uuid without dashes>` (always a safe identifier). */
export function chatChannel(conversationId: string): string {
  const hex = conversationId.replace(/-/g, '').toLowerCase()
  if (!/^[0-9a-f]{32}$/.test(hex)) throw new Error('Invalid conversation id')
  return `chat_${hex}`
}

export type ChatSignal = { kind: 'message' } | { kind: 'read'; readerId: string } | { kind: 'resync' }

/** Signals listeners of a conversation. Inside a transaction the NOTIFY is delivered on commit. */
export async function signalConversation(
  conversationId: string,
  signal: { kind: 'message' } | { kind: 'read'; readerId: string },
  tx?: Tx,
): Promise<void> {
  const payload = signal.kind === 'read' ? `read:${signal.readerId}` : 'message'
  await (tx ?? getDb()).execute(sql`select pg_notify(${chatChannel(conversationId)}, ${payload})`)
}

export function parseSignal(payload: string | undefined): ChatSignal {
  const m = /^read:([0-9a-f-]{36})$/i.exec(payload ?? '')
  return m?.[1] ? { kind: 'read', readerId: m[1] } : { kind: 'message' }
}

/** Called for each NOTIFY, and with `resync` after the LISTEN connection was re-established. */
type Listener = (signal: ChatSignal) => void

/**
 * One LISTEN connection per server process, shared by every open chat stream,
 * so open browser tabs do not each hold a database connection.
 */
class ChatHub {
  private client: Client | null = null
  private connecting: Promise<Client> | null = null
  private readonly channels = new Map<string, Set<Listener>>()
  private readonly listening = new Set<string>()
  private retryTimer: ReturnType<typeof setTimeout> | null = null

  async subscribe(conversationId: string, fn: Listener): Promise<() => void> {
    const channel = chatChannel(conversationId)
    let set = this.channels.get(channel)
    if (!set) {
      set = new Set()
      this.channels.set(channel, set)
    }
    set.add(fn)
    try {
      const client = await this.connect()
      // LISTEN is idempotent, so concurrent first subscribers are harmless
      if (!this.listening.has(channel)) {
        await client.query(`LISTEN ${channel}`)
        this.listening.add(channel)
      }
    } catch (err) {
      this.remove(channel, fn)
      throw err
    }
    return () => this.remove(channel, fn)
  }

  private remove(channel: string, fn: Listener): void {
    const set = this.channels.get(channel)
    if (!set) return
    set.delete(fn)
    if (set.size > 0) return
    this.channels.delete(channel)
    this.listening.delete(channel)
    this.client?.query(`UNLISTEN ${channel}`).catch((err: unknown) => console.error('[chat-hub] unlisten failed', err))
  }

  private connect(): Promise<Client> {
    if (this.client) return Promise.resolve(this.client)
    if (this.connecting) return this.connecting
    this.connecting = (async () => {
      const client = new Client({ connectionString: env().DATABASE_URL })
      client.on('notification', (msg) => {
        const signal = parseSignal(msg.payload)
        for (const fn of this.channels.get(msg.channel) ?? []) fn(signal)
      })
      client.on('error', (err) => {
        console.error('[chat-hub] connection error', err)
        this.drop(client)
      })
      client.on('end', () => this.drop(client))
      await client.connect()
      this.client = client
      return client
    })().finally(() => {
      this.connecting = null
    })
    return this.connecting
  }

  /** Lost connection: reconnect with backoff, re-LISTEN every channel, tell listeners to resync. */
  private drop(client: Client): void {
    if (this.client !== client) return
    this.client = null
    this.listening.clear()
    client.end().catch(() => undefined)
    this.scheduleReconnect(1000)
  }

  private scheduleReconnect(delayMs: number): void {
    if (this.retryTimer || this.channels.size === 0) return
    this.retryTimer = setTimeout(() => {
      this.retryTimer = null
      if (this.channels.size === 0) return
      this.connect()
        .then(async (c) => {
          for (const channel of this.channels.keys()) {
            await c.query(`LISTEN ${channel}`)
            this.listening.add(channel)
          }
          for (const set of this.channels.values()) for (const fn of set) fn({ kind: 'resync' })
        })
        .catch((err: unknown) => {
          console.error('[chat-hub] reconnect failed', err)
          if (this.client) this.drop(this.client)
          else this.scheduleReconnect(Math.min(delayMs * 2, 30_000))
        })
    }, delayMs)
  }
}

const g = globalThis as unknown as { chatHub?: ChatHub }

export function chatHub(): ChatHub {
  g.chatHub ??= new ChatHub()
  return g.chatHub
}
