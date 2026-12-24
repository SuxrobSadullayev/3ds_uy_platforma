import 'server-only'
import { and, eq, sql } from 'drizzle-orm'
import { getDb, schema } from '@/lib/db'
import { percentChange } from '@/lib/avm/model'
import { formatMoneyShort, formatNumber } from '@/lib/format'
import { notify } from '@/lib/services/notify'
import { currentWatchValue } from './queries'

const CHECK_INTERVAL = '1 hour'
const BATCH = 200
const WEEKLY_KIND = 'investor.weekly'

type ClaimedRow = {
  id: string
  user_id: string
  property_id: string | null
  region: string | null
  district: string | null
  threshold_percent: number
  baseline_value: string | number
}

const signed = (n: number) => `${n > 0 ? '+' : ''}${formatNumber(n, 1)}%`

/**
 * AI watch agent (TZ 5.3), run by /api/cron every minute:
 * 1) checks each watchlist item at most once per hour; a change ≥ threshold notifies (in-app + SMS + email)
 *    and resets the baseline;
 * 2) on Mondays (Tashkent time) sends each active investor one weekly market summary.
 * Rows are claimed atomically (SKIP LOCKED), so overlapping runs never double-notify.
 */
export async function runWatchlist(): Promise<{ processed: number; alerts: number; weekly: number }> {
  const db = getDb()
  const claimed = await db.execute<ClaimedRow>(sql`
    update watchlist set last_checked_at = now()
    where id in (
      select id from watchlist
      where last_checked_at is null or last_checked_at < now() - ${CHECK_INTERVAL}::interval
      order by last_checked_at nulls first
      limit ${BATCH}
      for update skip locked
    )
    returning id, user_id, property_id, region, district, threshold_percent, baseline_value
  `)

  let alerts = 0
  for (const row of claimed.rows) {
    try {
      const baseline = Number(row.baseline_value)
      const current = await currentWatchValue({ propertyId: row.property_id, region: row.region, district: row.district })
      if (current === null) continue
      const change = percentChange(baseline, current)
      if (change === null || Math.abs(change) < row.threshold_percent) continue
      const sent = await db.transaction(async (tx) => {
        // conditional reset: only the run that moves the baseline sends the alert
        const [updated] = await tx
          .update(schema.watchlist)
          .set({ baselineValue: Math.round(current) })
          .where(and(eq(schema.watchlist.id, row.id), eq(schema.watchlist.baselineValue, baseline)))
          .returning({ id: schema.watchlist.id })
        if (!updated) return false
        if (row.property_id) {
          const [prop] = await tx.select({ title: schema.properties.title }).from(schema.properties).where(eq(schema.properties.id, row.property_id)).limit(1)
          await notify(
            [row.user_id],
            {
              kind: 'investor.watch',
              title: `Narx o'zgardi: ${prop?.title ?? 'kuzatilayotgan mulk'}`,
              body: `${formatMoneyShort(baseline)} → ${formatMoneyShort(current)} (${signed(change)})`,
              link: `/mulklar/${row.property_id}`,
              channels: ['sms', 'email'],
            },
            tx,
          )
        } else {
          await notify(
            [row.user_id],
            {
              kind: 'investor.watch',
              title: `Tuman narxi o'zgardi: ${row.district}`,
              body: `1 m² mediana narxi: ${formatMoneyShort(baseline)} → ${formatMoneyShort(current)} (${signed(change)})`,
              link: `/investor/bozor?region=${encodeURIComponent(row.region ?? '')}`,
              channels: ['sms', 'email'],
            },
            tx,
          )
        }
        return true
      })
      if (sent) alerts++
    } catch (err) {
      console.error('[watchlist] item check failed', row.id, err)
    }
  }

  const weekly = isTashkentMonday(new Date()) ? await sendWeeklySummaries() : 0
  return { processed: claimed.rows.length, alerts, weekly }
}

export function isTashkentMonday(d: Date): boolean {
  return new Intl.DateTimeFormat('en-US', { weekday: 'short', timeZone: 'Asia/Tashkent' }).format(d) === 'Mon'
}

type DistrictMove = { district: string; region: string; change: number }

/** Market summary text for the last week: most active districts and the biggest 30-day median moves. */
async function weeklySummaryText(): Promise<string> {
  const db = getDb()
  const active = await db.execute<{ district: string; n: number }>(sql`
    select district, count(*)::int as n from properties
    where deal_type = 'sale' and status = 'active' and coalesce(published_at, created_at) >= now() - interval '7 days'
    group by district order by n desc limit 3
  `)
  const moves = await db.execute<{ region: string; district: string; recent: number; prior: number }>(sql`
    with pts as (
      select region, district, price::float8 / area_m2::float8 as ppm2, coalesce(published_at, created_at) as at
      from properties
      where deal_type = 'sale' and status in ('active', 'sold') and area_m2 > 0
        and coalesce(published_at, created_at) >= now() - interval '90 days'
    )
    select region, district,
      percentile_cont(0.5) within group (order by ppm2) filter (where at >= now() - interval '30 days') as recent,
      percentile_cont(0.5) within group (order by ppm2) filter (where at < now() - interval '30 days') as prior
    from pts group by region, district
    having count(*) filter (where at >= now() - interval '30 days') >= 3
       and count(*) filter (where at < now() - interval '30 days') >= 3
  `)
  const changes: DistrictMove[] = moves.rows
    .map((r) => ({ region: r.region, district: r.district, change: percentChange(Number(r.prior), Number(r.recent)) }))
    .filter((m): m is DistrictMove => m.change !== null)
    .sort((a, b) => b.change - a.change)
  const parts: string[] = []
  if (active.rows.length > 0) parts.push(`Eng faol hududlar (yangi e'lonlar): ${active.rows.map((r) => `${r.district} (${r.n})`).join(', ')}.`)
  const up = changes.filter((c) => c.change > 0).slice(0, 3)
  const down = changes.filter((c) => c.change < 0).slice(-3).reverse()
  if (up.length > 0) parts.push(`O'sish: ${up.map((c) => `${c.district} ${signed(c.change)}`).join(', ')}.`)
  if (down.length > 0) parts.push(`Tushish: ${down.map((c) => `${c.district} ${signed(c.change)}`).join(', ')}.`)
  return parts.length > 0 ? parts.join(' ') : "O'tgan haftada bozorda sezilarli o'zgarish kuzatilmadi."
}

/** One summary per investor per week; an advisory lock serializes concurrent cron runs. */
async function sendWeeklySummaries(): Promise<number> {
  return getDb().transaction(async (tx) => {
    const lock = await tx.execute<{ ok: boolean }>(sql`select pg_try_advisory_xact_lock(hashtext(${WEEKLY_KIND})) as ok`)
    if (!lock.rows[0]?.ok) return 0
    const due = await tx.execute<{ id: string }>(sql`
      select u.id from users u
      where u.status = 'active' and u.role = 'investor'
        and (exists (select 1 from watchlist w where w.user_id = u.id) or exists (select 1 from holdings h where h.investor_id = u.id))
        and not exists (
          select 1 from notifications n
          where n.user_id = u.id and n.kind = ${WEEKLY_KIND} and n.created_at > now() - interval '6 days'
        )
      limit 500
    `)
    if (due.rows.length === 0) return 0
    const body = await weeklySummaryText()
    await notify(
      due.rows.map((r) => r.id),
      { kind: WEEKLY_KIND, title: 'Haftalik bozor xulosasi', body, link: '/investor/bozor', channels: ['email'] },
      tx,
    )
    return due.rows.length
  })
}
