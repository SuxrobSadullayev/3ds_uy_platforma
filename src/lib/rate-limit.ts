import 'server-only'
import { sql } from 'drizzle-orm'
import { getDb } from '@/lib/db'

/**
 * Fixed-window rate limit stored in Postgres, so it holds across app instances.
 * Returns true when the call is allowed.
 */
export async function rateLimit(key: string, limit: number, windowSeconds: number): Promise<boolean> {
  const result = await getDb().execute<{ count: number }>(sql`
    insert into rate_limits (key, count, reset_at)
    values (${key}, 1, now() + make_interval(secs => ${windowSeconds}))
    on conflict (key) do update set
      count = case when rate_limits.reset_at < now() then 1 else rate_limits.count + 1 end,
      reset_at = case when rate_limits.reset_at < now() then excluded.reset_at else rate_limits.reset_at end
    returning count
  `)
  return (result.rows[0]?.count ?? 0) <= limit
}
