import 'server-only'
import { drizzle, type NodePgDatabase } from 'drizzle-orm/node-postgres'
import { Pool } from 'pg'
import { env } from '@/lib/env'
import * as schema from './schema'

export type Db = NodePgDatabase<typeof schema>
export type Tx = Parameters<Parameters<Db['transaction']>[0]>[0]

const globalForDb = globalThis as unknown as { pool?: Pool; db?: Db }

function create(): { pool: Pool; db: Db } {
  const pool = new Pool({ connectionString: env().DATABASE_URL, max: 10, idleTimeoutMillis: 30_000 })
  pool.on('error', (err) => console.error('[db] idle client error', err))
  return { pool, db: drizzle(pool, { schema }) }
}

// Reuse one pool across dev hot reloads.
export function getDb(): Db {
  if (!globalForDb.db) Object.assign(globalForDb, create())
  return globalForDb.db as Db
}

export function getPool(): Pool {
  getDb()
  return globalForDb.pool as Pool
}

export { schema }
