import 'server-only'
import { getDb, schema, type Tx } from '@/lib/db'
import { clientInfo } from '@/lib/auth/session'

export type AuditEntry = {
  actorId: string | null
  action: string
  entityType: string
  entityId?: string | null
  metadata?: Record<string, unknown>
}

/** Append-only audit trail: who did what, when, from which IP. Pass tx to log atomically with the change. */
export async function audit(entry: AuditEntry, tx?: Tx): Promise<void> {
  const { ip, userAgent } = await clientInfo().catch(() => ({ ip: null, userAgent: null }))
  await (tx ?? getDb()).insert(schema.auditLogs).values({
    actorId: entry.actorId,
    action: entry.action,
    entityType: entry.entityType,
    entityId: entry.entityId ?? null,
    metadata: entry.metadata ?? null,
    ip,
    userAgent,
  })
}
