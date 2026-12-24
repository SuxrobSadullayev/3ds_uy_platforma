import Link from 'next/link'
import { notFound } from 'next/navigation'
import type { ReactNode } from 'react'
import { ActionForm } from '@/components/admin/action-form'
import { statusTone } from '@/components/admin/tones'
import { Badge } from '@/components/ui/badge'
import { Card, CardBody, CardHeader, PageHeader, Stat } from '@/components/ui/card'
import { Field, Select } from '@/components/ui/form'
import { Table, Td, Th } from '@/components/ui/table'
import { requirePageUser } from '@/lib/auth/rbac'
import { schema } from '@/lib/db'
import { formatDateTime, formatNumber, formatPhone } from '@/lib/format'
import { getLocale, getT } from '@/lib/i18n/server'
import { uuid } from '@/lib/validation/common'
import { blockUser, changeUserRole, resetTwoFactor, unblockUser } from '@/server/admin/actions'
import { getUserDetail } from '@/server/admin/queries'

export default async function AdminUserDetail({ params }: { params: Promise<{ id: string }> }) {
  const admin = await requirePageUser('super_admin')
  const { id } = await params
  if (!uuid.safeParse(id).success) notFound()
  const [t, locale, detail] = await Promise.all([getT(), getLocale(), getUserDetail(id)])
  if (!detail) notFound()
  const { user } = detail
  const u = t.admin.users
  const self = user.id === admin.id
  const row = (label: string, value: ReactNode) => (
    <div className="flex justify-between gap-4 border-b border-border py-2 text-sm last:border-0">
      <dt className="text-muted">{label}</dt>
      <dd className="text-right">{value}</dd>
    </div>
  )
  return (
    <>
      <Link href="/admin/foydalanuvchilar" className="mb-3 inline-block text-sm text-muted hover:text-fg">
        ← {t.admin.common.back}
      </Link>
      <PageHeader
        title={user.fullName}
        description={user.email}
        actions={
          <>
            <Badge tone={statusTone(user.status)}>{t.admin.userStatus[user.status]}</Badge>
            <Badge tone="brand">{t.common.roles[user.role]}</Badge>
          </>
        }
      />
      <div className="grid gap-4 sm:grid-cols-3">
        <Stat label={u.sessions} value={formatNumber(detail.sessions, 0)} />
        <Stat label={u.listings} value={formatNumber(detail.listings, 0)} />
        <Stat label={u.deals} value={formatNumber(detail.deals, 0)} />
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader title={u.profile} />
          <CardBody>
            <dl>
              {row(u.email, user.email)}
              {row(u.phone, user.phone ? formatPhone(user.phone) : t.admin.common.none)}
              {row(u.role, t.common.roles[user.role])}
              {row(u.kyc, <Badge tone={statusTone(user.kycStatus)}>{t.admin.kycStatus[user.kycStatus]}</Badge>)}
              {row(u.twoFa, user.totpEnabled ? u.enabled : u.disabled)}
              {row(
                u.org,
                user.orgId ? (
                  <Link href={`/admin/tashkilotlar?q=${encodeURIComponent(user.orgName ?? '')}`} className="hover:underline">
                    {user.orgName} {user.orgStatus ? `(${t.admin.orgStatus[user.orgStatus]})` : ''}
                  </Link>
                ) : (
                  t.admin.common.none
                ),
              )}
              {row(u.bonus, formatNumber(user.bonusPoints, 0))}
              {row(u.created, formatDateTime(user.createdAt, locale))}
              {row(u.lastLogin, user.lastLoginAt ? formatDateTime(user.lastLoginAt, locale) : t.admin.common.none)}
            </dl>
          </CardBody>
        </Card>

        <Card>
          <CardHeader title={t.admin.common.actions} />
          <CardBody className="flex flex-col gap-5">
            {self ? (
              <p className="text-sm text-muted">{u.ownAccount}</p>
            ) : (
              <>
                {user.status === 'active' ? (
                  <ActionForm action={blockUser} hidden={{ userId: user.id }} submitLabel={u.block} variant="danger" confirm={u.blockConfirm} success={u.blocked} />
                ) : (
                  <ActionForm action={unblockUser} hidden={{ userId: user.id }} submitLabel={u.unblock} success={u.unblocked} />
                )}
                <ActionForm action={changeUserRole} hidden={{ userId: user.id }} submitLabel={u.changeRole} confirm={t.admin.common.confirm} success={u.roleChanged}>
                  <Field id="role" label={u.newRole}>
                    <Select id="role" name="role" defaultValue={user.role}>
                      {schema.userRole.enumValues.map((r) => (
                        <option key={r} value={r}>{t.common.roles[r]}</option>
                      ))}
                    </Select>
                  </Field>
                </ActionForm>
              </>
            )}
            {user.totpEnabled && !self ? (
              <ActionForm action={resetTwoFactor} hidden={{ userId: user.id }} submitLabel={u.resetTwoFa} variant="outline" confirm={u.resetTwoFaConfirm} success={u.twoFaReset} />
            ) : null}
          </CardBody>
        </Card>
      </div>

      <Card className="mt-6">
        <CardHeader title={u.recentAudit} action={<Link href={`/admin/audit?actor=${encodeURIComponent(user.email)}`} className="text-sm text-brand-600 hover:underline dark:text-brand-200">{t.admin.nav.audit}</Link>} />
        {detail.recentAudit.length === 0 ? (
          <CardBody><p className="text-sm text-muted">{u.noAudit}</p></CardBody>
        ) : (
          <Table>
            <thead>
              <tr>
                <Th>{t.admin.audit.time}</Th>
                <Th>{t.admin.audit.action}</Th>
                <Th>{t.admin.audit.entity}</Th>
                <Th>{t.admin.audit.actor}</Th>
                <Th>{t.admin.audit.ip}</Th>
              </tr>
            </thead>
            <tbody>
              {detail.recentAudit.map((a) => (
                <tr key={a.id}>
                  <Td className="whitespace-nowrap">{formatDateTime(a.createdAt, locale)}</Td>
                  <Td className="font-mono text-xs">{a.action}</Td>
                  <Td className="text-xs">{a.entityType}{a.entityId ? ` · ${a.entityId.slice(0, 8)}` : ''}</Td>
                  <Td className="text-xs">{a.actorEmail ?? t.admin.audit.system}</Td>
                  <Td className="font-mono text-xs">{a.ip ?? t.admin.common.none}</Td>
                </tr>
              ))}
            </tbody>
          </Table>
        )}
      </Card>
    </>
  )
}
