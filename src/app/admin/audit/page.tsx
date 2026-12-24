import Link from 'next/link'
import { FilterForm } from '@/components/admin/filter-form'
import { Pagination } from '@/components/admin/pagination'
import { Card, EmptyState, PageHeader } from '@/components/ui/card'
import { Field, Input, Select } from '@/components/ui/form'
import { Table, Td, Th } from '@/components/ui/table'
import { parseLocalDate } from '@/lib/admin/period'
import { parsePage, pickString } from '@/lib/admin/shape'
import { requirePageUser } from '@/lib/auth/rbac'
import { formatDateTime } from '@/lib/format'
import { getLocale, getT } from '@/lib/i18n/server'
import { AUDIT_PAGE_SIZE, listAudit } from '@/server/admin/queries'

type SP = Promise<Record<string, string | string[] | undefined>>

export default async function AdminAudit({ searchParams }: { searchParams: SP }) {
  await requirePageUser('super_admin')
  const sp = await searchParams
  const date = (raw: string | string[] | undefined) => {
    const v = pickString(raw, 10)
    return v && parseLocalDate(v) ? v : undefined
  }
  const f = {
    actor: pickString(sp.actor, 254),
    action: pickString(sp.action, 100),
    entityType: pickString(sp.entityType, 60),
    ip: pickString(sp.ip, 64),
    from: date(sp.from),
    to: date(sp.to),
  }
  const page = parsePage(sp.page)
  const [t, locale, { rows, total, entityTypes }] = await Promise.all([getT(), getLocale(), listAudit({ ...f, page })])
  const a = t.admin.audit
  return (
    <>
      <PageHeader title={a.title} description={a.subtitle} />
      <FilterForm basePath="/admin/audit">
        <Field id="actor" label={a.actor}>
          <Input id="actor" name="actor" type="search" defaultValue={f.actor} />
        </Field>
        <Field id="action" label={a.actionPrefix}>
          <Input id="action" name="action" defaultValue={f.action} placeholder={a.actionPlaceholder} />
        </Field>
        <Field id="entityType" label={a.entityType}>
          <Select id="entityType" name="entityType" defaultValue={f.entityType ?? ''}>
            <option value="">{t.admin.common.all}</option>
            {entityTypes.map((e) => <option key={e} value={e}>{e}</option>)}
          </Select>
        </Field>
        <Field id="ip" label={a.ip}>
          <Input id="ip" name="ip" defaultValue={f.ip} className="w-40" />
        </Field>
        <Field id="from" label={t.admin.common.from}>
          <Input id="from" name="from" type="date" defaultValue={f.from} />
        </Field>
        <Field id="to" label={t.admin.common.to}>
          <Input id="to" name="to" type="date" defaultValue={f.to} />
        </Field>
      </FilterForm>
      {rows.length === 0 ? (
        <EmptyState title={a.empty} />
      ) : (
        <Card>
          <Table>
            <thead>
              <tr>
                <Th>{a.time}</Th>
                <Th>{a.actor}</Th>
                <Th>{a.action}</Th>
                <Th>{a.entity}</Th>
                <Th>{a.ip}</Th>
                <Th>{a.metadata}</Th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.id}>
                  <Td className="whitespace-nowrap align-top">{formatDateTime(r.createdAt, locale)}</Td>
                  <Td className="align-top text-xs">
                    {r.actorId ? <Link href={`/admin/foydalanuvchilar/${r.actorId}`} className="hover:underline">{r.actorEmail}</Link> : a.system}
                  </Td>
                  <Td className="align-top font-mono text-xs">{r.action}</Td>
                  <Td className="align-top text-xs">
                    {r.entityType}
                    {r.entityId ? <div className="font-mono break-all text-muted">{r.entityId}</div> : null}
                  </Td>
                  <Td className="align-top font-mono text-xs" title={r.userAgent ?? undefined}>{r.ip ?? t.admin.common.none}</Td>
                  <Td className="max-w-md align-top text-xs">
                    {r.metadata ? (
                      <details>
                        <summary className="cursor-pointer text-muted">JSON</summary>
                        <pre className="mt-1 max-h-64 overflow-auto rounded bg-surface-2 p-2 whitespace-pre-wrap break-all">{JSON.stringify(r.metadata, null, 2)}</pre>
                      </details>
                    ) : (
                      t.admin.common.none
                    )}
                  </Td>
                </tr>
              ))}
            </tbody>
          </Table>
        </Card>
      )}
      <Pagination basePath="/admin/audit" params={f} page={page} total={total} pageSize={AUDIT_PAGE_SIZE} />
    </>
  )
}
