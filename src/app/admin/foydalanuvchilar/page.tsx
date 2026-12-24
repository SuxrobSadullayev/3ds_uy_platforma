import Link from 'next/link'
import { FilterForm } from '@/components/admin/filter-form'
import { Pagination } from '@/components/admin/pagination'
import { statusTone } from '@/components/admin/tones'
import { Badge } from '@/components/ui/badge'
import { ButtonLink } from '@/components/ui/button'
import { Card, EmptyState, PageHeader } from '@/components/ui/card'
import { Field, Input, Select } from '@/components/ui/form'
import { Table, Td, Th } from '@/components/ui/table'
import { PAGE_SIZE, parsePage, pickEnum, pickString } from '@/lib/admin/shape'
import { requirePageUser } from '@/lib/auth/rbac'
import { schema } from '@/lib/db'
import { formatDate, formatPhone } from '@/lib/format'
import { getLocale, getT } from '@/lib/i18n/server'
import { listUsers } from '@/server/admin/queries'

type SP = Promise<Record<string, string | string[] | undefined>>

export default async function AdminUsers({ searchParams }: { searchParams: SP }) {
  await requirePageUser('super_admin')
  const sp = await searchParams
  const f = {
    q: pickString(sp.q, 100),
    role: pickEnum(sp.role, schema.userRole.enumValues),
    status: pickEnum(sp.status, schema.userStatus.enumValues),
    kyc: pickEnum(sp.kyc, schema.kycStatus.enumValues),
    page: parsePage(sp.page),
  }
  const [t, locale, { rows, total }] = await Promise.all([getT(), getLocale(), listUsers(f)])
  const u = t.admin.users
  return (
    <>
      <PageHeader title={u.title} description={u.subtitle} actions={<ButtonLink href="/admin/foydalanuvchilar/yangi">{u.newStaff}</ButtonLink>} />
      <FilterForm basePath="/admin/foydalanuvchilar">
        <Field id="q" label={u.search} className="min-w-56 flex-1">
          <Input id="q" name="q" type="search" defaultValue={f.q} placeholder={u.searchPlaceholder} />
        </Field>
        <Field id="role" label={u.role}>
          <Select id="role" name="role" defaultValue={f.role ?? ''}>
            <option value="">{t.admin.common.all}</option>
            {schema.userRole.enumValues.map((r) => (
              <option key={r} value={r}>{t.common.roles[r]}</option>
            ))}
          </Select>
        </Field>
        <Field id="status" label={u.status}>
          <Select id="status" name="status" defaultValue={f.status ?? ''}>
            <option value="">{t.admin.common.all}</option>
            {schema.userStatus.enumValues.map((s) => (
              <option key={s} value={s}>{t.admin.userStatus[s]}</option>
            ))}
          </Select>
        </Field>
        <Field id="kyc" label={u.kyc}>
          <Select id="kyc" name="kyc" defaultValue={f.kyc ?? ''}>
            <option value="">{t.admin.common.all}</option>
            {schema.kycStatus.enumValues.map((s) => (
              <option key={s} value={s}>{t.admin.kycStatus[s]}</option>
            ))}
          </Select>
        </Field>
      </FilterForm>

      {rows.length === 0 ? (
        <EmptyState title={u.empty} />
      ) : (
        <Card>
          <Table>
            <thead>
              <tr>
                <Th>{u.name}</Th>
                <Th>{u.role}</Th>
                <Th>{u.status}</Th>
                <Th>{u.kyc}</Th>
                <Th>{u.created}</Th>
                <Th>{u.lastLogin}</Th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.id}>
                  <Td>
                    <Link href={`/admin/foydalanuvchilar/${r.id}`} className="font-medium hover:underline">
                      {r.fullName}
                    </Link>
                    <div className="text-xs text-muted">
                      {r.email}
                      {r.phone ? ` · ${formatPhone(r.phone)}` : ''}
                      {r.orgName ? ` · ${r.orgName}` : ''}
                    </div>
                  </Td>
                  <Td>{t.common.roles[r.role]}</Td>
                  <Td><Badge tone={statusTone(r.status)}>{t.admin.userStatus[r.status]}</Badge></Td>
                  <Td><Badge tone={statusTone(r.kycStatus)}>{t.admin.kycStatus[r.kycStatus]}</Badge></Td>
                  <Td className="whitespace-nowrap">{formatDate(r.createdAt, locale)}</Td>
                  <Td className="whitespace-nowrap">{r.lastLoginAt ? formatDate(r.lastLoginAt, locale) : t.admin.common.none}</Td>
                </tr>
              ))}
            </tbody>
          </Table>
        </Card>
      )}
      <Pagination basePath="/admin/foydalanuvchilar" params={{ q: f.q, role: f.role, status: f.status, kyc: f.kyc }} page={f.page} total={total} pageSize={PAGE_SIZE} />
    </>
  )
}
