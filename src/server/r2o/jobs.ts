import 'server-only'
import { sql } from 'drizzle-orm'
import { getDb } from '@/lib/db'
import { formatMoney } from '@/lib/format'
import { notify } from '@/lib/services/notify'

const REMINDER_DAYS = 3
const REMINDER_KIND = 'r2o.reminder'

type Row = { id: string; agreement_id: string; seq: number; due_date: string; amount: number; tenant_id: string; seller_id: string; title: string }

/**
 * Periodic job (every minute via /api/cron). Idempotent:
 * - due instalments past their due date (Asia/Tashkent) become 'overdue'; tenant and seller are
 *   notified once, at the transition;
 * - tenants get one reminder per instalment within REMINDER_DAYS of its due date (deduplicated by
 *   the notification row itself).
 * A transaction-level advisory lock keeps concurrent cron runs from double-notifying.
 */
export async function markOverdueInstallments(): Promise<{ overdue: number; reminded: number }> {
  return getDb().transaction(async (tx) => {
    const lock = await tx.execute<{ ok: boolean }>(sql`select pg_try_advisory_xact_lock(hashtext('job:r2o-installments')) as ok`)
    if (!lock.rows[0]?.ok) return { overdue: 0, reminded: 0 }

    const overdue = await tx.execute<Row>(sql`
      update r2o_installments i set status = 'overdue'
      from r2o_agreements a join properties p on p.id = a.property_id
      where a.id = i.agreement_id
        and a.status in ('active', 'extended')
        and i.status = 'due'
        and i.due_date < (now() at time zone 'Asia/Tashkent')::date
      returning i.id, i.agreement_id, i.seq, i.due_date::text as due_date, i.amount::bigint as amount, a.tenant_id, a.seller_id, p.title
    `)
    for (const r of overdue.rows) {
      const amount = formatMoney(Number(r.amount))
      await notify(
        [r.tenant_id],
        { kind: 'r2o.overdue', title: "Rent-to-Own to'lovi kechikdi", body: `"${r.title}": ${r.seq}-to'lov (${amount}) muddati ${r.due_date} edi. Iltimos, tezroq to'lang.`, link: `/rent-to-own/${r.agreement_id}`, channels: ['sms', 'email'] },
        tx,
      )
      await notify(
        [r.seller_id],
        { kind: 'r2o.overdue', title: "Ijarachi to'lovni kechiktirdi", body: `"${r.title}": ${r.seq}-to'lov (${amount}), muddati ${r.due_date}.`, link: `/rent-to-own/${r.agreement_id}`, channels: ['email'] },
        tx,
      )
    }

    const upcoming = await tx.execute<Row>(sql`
      select i.id, i.agreement_id, i.seq, i.due_date::text as due_date, i.amount::bigint as amount, a.tenant_id, a.seller_id, p.title
      from r2o_installments i
      join r2o_agreements a on a.id = i.agreement_id
      join properties p on p.id = a.property_id
      where a.status in ('active', 'extended')
        and i.status = 'due'
        and i.due_date between (now() at time zone 'Asia/Tashkent')::date
                           and (now() at time zone 'Asia/Tashkent')::date + ${REMINDER_DAYS}::int
        and not exists (
          select 1 from notifications n
          where n.user_id = a.tenant_id and n.kind = ${REMINDER_KIND} and n.link = '/rent-to-own/' || a.id::text || '#i' || i.seq::text
        )
      limit 500
    `)
    for (const r of upcoming.rows) {
      await notify(
        [r.tenant_id],
        {
          kind: REMINDER_KIND,
          title: "Rent-to-Own to'lovi yaqinlashmoqda",
          body: `"${r.title}": ${r.seq}-to'lov (${formatMoney(Number(r.amount))}) muddati ${r.due_date}.`,
          // The link doubles as the per-instalment dedupe key checked above.
          link: `/rent-to-own/${r.agreement_id}#i${r.seq}`,
          channels: ['sms', 'email'],
        },
        tx,
      )
    }
    return { overdue: overdue.rows.length, reminded: upcoming.rows.length }
  })
}
