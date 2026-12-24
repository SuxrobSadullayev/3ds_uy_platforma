import 'server-only'
import { Client } from 'pg'
import { env } from '@/lib/env'
import { auctionChannel } from '@/lib/auction/rules'

/** Called with the raw NOTIFY payload, or null after a reconnect (events may have been missed: resync). */
type Listener = (payload: string | null) => void

/**
 * One dedicated LISTEN connection per server process, multiplexed over all open SSE streams,
 * so viewers do not each hold a database connection.
 */
class AuctionHub {
  private client: Client | null = null
  private connecting: Promise<Client> | null = null
  private readonly channels = new Map<string, Set<Listener>>()
  private retryTimer: ReturnType<typeof setTimeout> | null = null

  async subscribe(auctionId: string, fn: Listener): Promise<() => void> {
    const channel = auctionChannel(auctionId)
    let set = this.channels.get(channel)
    const first = !set
    if (!set) {
      set = new Set()
      this.channels.set(channel, set)
    }
    set.add(fn)
    if (first) {
      try {
        const client = await this.connect()
        await client.query(`LISTEN "${channel}"`)
      } catch (err) {
        this.unsubscribe(channel, fn)
        throw err
      }
    }
    return () => this.unsubscribe(channel, fn)
  }

  private unsubscribe(channel: string, fn: Listener): void {
    const set = this.channels.get(channel)
    if (!set) return
    set.delete(fn)
    if (set.size > 0) return
    this.channels.delete(channel)
    this.client?.query(`UNLISTEN "${channel}"`).catch((err: unknown) => console.error('[auction-hub] unlisten failed', err))
  }

  private connect(): Promise<Client> {
    if (this.client) return Promise.resolve(this.client)
    if (this.connecting) return this.connecting
    this.connecting = (async () => {
      const client = new Client({ connectionString: env().DATABASE_URL })
      client.on('notification', (msg) => {
        for (const fn of this.channels.get(msg.channel) ?? []) fn(msg.payload ?? '')
      })
      client.on('error', (err) => {
        console.error('[auction-hub] connection error', err)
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

  /** Lost connection: reconnect, re-LISTEN every channel and tell listeners to resync. */
  private drop(client: Client): void {
    if (this.client !== client) return
    this.client = null
    client.end().catch(() => undefined)
    this.scheduleReconnect()
  }

  private scheduleReconnect(): void {
    if (this.retryTimer || this.channels.size === 0) return
    this.retryTimer = setTimeout(() => {
      this.retryTimer = null
      this.connect()
        .then(async (c) => {
          for (const channel of this.channels.keys()) await c.query(`LISTEN "${channel}"`)
          for (const set of this.channels.values()) for (const fn of set) fn(null)
        })
        .catch((err: unknown) => {
          console.error('[auction-hub] reconnect failed', err)
          if (this.client) this.drop(this.client)
          else this.scheduleReconnect()
        })
    }, 2000)
  }
}

const g = globalThis as unknown as { auctionHub?: AuctionHub }

export function auctionHub(): AuctionHub {
  g.auctionHub ??= new AuctionHub()
  return g.auctionHub
}
