import 'server-only'
import { and, asc, eq, gt, isNull, lt, lte, ne, or, sql } from 'drizzle-orm'
import { catalogHref } from '@/lib/catalog/filters'
import { getDb, schema } from '@/lib/db'
import { fmt } from '@/lib/format'
import { dictionaries } from '@/lib/i18n/dictionaries'
import { isLocale } from '@/lib/i18n/config'
import { rankCandidates } from '@/lib/match/score'
import { rateLimit } from '@/lib/rate-limit'
import { notify } from '@/lib/services/notify'
import { catalogWhere } from '@/server/properties/queries'
import { savedFilters, searchCriteria } from './filters'
import { getMatchProfile, matchColumns } from './queries'

const DAY_MS = 24 * 60 * 60 * 1000
const SEARCH_BATCH = 200
const DIGEST_BATCH = 25
/** Minimum AI Match score for a new listing to be announced in the daily digest. */
const DIGEST_MIN_SCORE = 60

function dict(locale: string) {
  return dictionaries[isLocale(locale) ? locale : 'uz'].buyer.jobs
}

/**
 * Saved-search alerts, evaluated at most once per 24h per search (TZ 3.2 / 5.2).
 * `lastNotifiedAt` is the cursor: listings published in (lastNotifiedAt, now] are announced, then the
 * cursor moves to now whether or not anything matched, so every search is checked once a day and
 * none starves the batch. Claiming the row with a compare-and-set makes overlapping runs safe.
 */
export async function notifySavedSearches(): Promise<{ processed: number; notified: number; digests: number }> {
  const db = getDb()
  const now = new Date()
  const due = await db
    .select({
      id: schema.savedSearches.id,
      userId: schema.savedSearches.userId,
      name: schema.savedSearches.name,
      filters: schema.savedSearches.filters,
      lastNotifiedAt: schema.savedSearches.lastNotifiedAt,
      createdAt: schema.savedSearches.createdAt,
      locale: schema.users.locale,
    })
    .from(schema.savedSearches)
    .innerJoin(schema.users, eq(schema.savedSearches.userId, schema.users.id))
    .where(
      and(
        eq(schema.savedSearches.notify, true),
        eq(schema.users.status, 'active'),
        or(isNull(schema.savedSearches.lastNotifiedAt), lt(schema.savedSearches.lastNotifiedAt, new Date(now.getTime() - DAY_MS))),
      ),
    )
    .orderBy(sql`${schema.savedSearches.lastNotifiedAt} asc nulls first`)
    .limit(SEARCH_BATCH)

  let processed = 0
  let notified = 0
  for (const s of due) {
    try {
      const sent = await db.transaction(async (tx) => {
        const from = s.lastNotifiedAt ?? s.createdAt
        const claimed = await tx
          .update(schema.savedSearches)
          .set({ lastNotifiedAt: now })
          .where(
            and(
              eq(schema.savedSearches.id, s.id),
              // JS dates have millisecond precision, Postgres timestamps microsecond
              s.lastNotifiedAt
                ? sql`date_trunc('milliseconds', ${schema.savedSearches.lastNotifiedAt}) = ${s.lastNotifiedAt}`
                : isNull(schema.savedSearches.lastNotifiedAt),
            ),
          )
          .returning({ id: schema.savedSearches.id })
        if (claimed.length === 0) return 'skipped' as const // another run took it

        const filters = searchCriteria(savedFilters(s.filters))
        const [row] = await tx
          .select({ n: sql<number>`count(*)::int` })
          .from(schema.properties)
          .where(
            and(
              catalogWhere(filters),
              ne(schema.properties.ownerId, s.userId),
              gt(schema.properties.publishedAt, from),
              lte(schema.properties.publishedAt, now),
            ),
          )
        const n = row?.n ?? 0
        if (n === 0) return 'checked' as const
        const t = dict(s.locale)
        await notify(
          [s.userId],
          {
            kind: 'saved_search',
            title: fmt(t.savedSearchTitle, { name: s.name }),
            body: fmt(t.savedSearchBody, { n }),
            link: catalogHref(filters, { sort: 'newest' }),
            channels: ['email'],
          },
          tx,
        )
        return 'notified' as const
      })
      if (sent !== 'skipped') processed += 1
      if (sent === 'notified') notified += 1
    } catch (err) {
      console.error('[buyer-jobs] saved search failed', s.id, err)
    }
  }

  let digests = 0
  try {
    digests = await sendDailyMatchDigests(now)
  } catch (err) {
    console.error('[buyer-jobs] daily match digest failed', err)
  }
  return { processed, notified, digests }
}

/**
 * Daily AI Match digest (TZ 5.2): new listings of the last 24h that score well against an active buyer's
 * profile. The once-per-day claim reuses the shared rate-limit counter, so it holds across instances.
 */
async function sendDailyMatchDigests(now: Date): Promise<number> {
  const db = getDb()
  const since = new Date(now.getTime() - DAY_MS)
  const users = await db
    .select({ id: schema.users.id, locale: schema.users.locale })
    .from(schema.users)
    .where(
      and(
        eq(schema.users.role, 'buyer'),
        eq(schema.users.status, 'active'),
        sql`exists (select 1 from ${schema.propertyEvents} e where e.user_id = ${schema.users.id} and e.created_at > ${new Date(now.getTime() - 30 * DAY_MS)})`,
        sql`not exists (select 1 from ${schema.rateLimits} rl where rl.key = 'ai-match-digest:' || ${schema.users.id}::text and rl.reset_at > now())`,
      ),
    )
    .orderBy(asc(schema.users.id))
    .limit(DIGEST_BATCH)
  if (users.length === 0) return 0

  const fresh = await db
    .select({ ...matchColumns, ownerId: schema.properties.ownerId })
    .from(schema.properties)
    .where(and(eq(schema.properties.status, 'active'), gt(schema.properties.publishedAt, since)))
    .orderBy(sql`${schema.properties.publishedAt} desc`)
    .limit(500)

  let sent = 0
  for (const u of users) {
    if (!(await rateLimit(`ai-match-digest:${u.id}`, 1, 86_400))) continue
    if (fresh.length === 0) continue
    try {
      const profile = await getMatchProfile(u.id, now)
      const own = await db
        .select({ propertyId: schema.favorites.propertyId })
        .from(schema.favorites)
        .where(eq(schema.favorites.userId, u.id))
      const favorited = new Set(own.map((f) => f.propertyId))
      const ranked = rankCandidates(
        profile,
        fresh.filter((p) => p.ownerId !== u.id && !favorited.has(p.id)),
        50,
      ).filter((r) => r.score >= DIGEST_MIN_SCORE)
      if (ranked.length === 0) continue
      const t = dict(u.locale)
      await notify([u.id], {
        kind: 'ai_match',
        title: t.matchDigestTitle,
        body: fmt(t.matchDigestBody, { n: ranked.length, title: ranked[0]?.property.title ?? '' }),
        link: '/xaridor/tavsiyalar',
        channels: ['email'],
      })
      sent += 1
    } catch (err) {
      console.error('[buyer-jobs] digest failed for user', u.id, err)
    }
  }
  return sent
}
