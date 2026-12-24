import { AlertTriangle, BadgeCheck, Building2, Percent, TrendingUp, Users, Wallet } from 'lucide-react'
import Link from 'next/link'
import { AdminChart } from '@/components/admin/charts'
import { AutoRefresh } from '@/components/admin/auto-refresh'
import { Card, CardBody, CardHeader, PageHeader, Stat } from '@/components/ui/card'
import { requirePageUser } from '@/lib/auth/rbac'
import { schema } from '@/lib/db'
import { fmt, formatMoneyShort, formatNumber } from '@/lib/format'
import { getLocale, getT } from '@/lib/i18n/server'
import { dashboardStats } from '@/server/admin/queries'

export const dynamic = 'force-dynamic'

export default async function AdminDashboard() {
  await requirePageUser('super_admin')
  const [t, locale, s] = await Promise.all([getT(), getLocale(), dashboardStats()])
  const d = t.admin.dashboard
  const link = 'font-medium text-brand-600 hover:underline dark:text-brand-200'
  return (
    <>
      <PageHeader title={d.title} description={d.subtitle} actions={<AutoRefresh seconds={60} />} />

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Stat label={d.revenue} value={formatMoneyShort(s.revenueTotal, locale)} hint={d.revenueHint} icon={<Wallet />} />
        <Stat label={d.commission} value={formatMoneyShort(s.commissionTotal, locale)} hint={d.commissionHint} icon={<TrendingUp />} />
        <Stat label={d.users} value={formatNumber(s.totalUsers, 0)} hint={fmt(d.usersHint, { n: s.newUsersToday })} icon={<Users />} />
        <Stat label={d.activeListings} value={formatNumber(s.listingsByStatus.active, 0)} icon={<Building2 />} />
        <Stat label={d.conversion} value={`${formatNumber(s.conversion)}%`} hint={d.conversionHint} icon={<Percent />} />
        <Stat
          label={d.pendingModeration}
          value={formatNumber(s.pendingModeration, 0)}
          hint={<Link href="/admin/moderatsiya" className={link}>{d.review}</Link>}
          icon={<AlertTriangle />}
        />
        <Stat
          label={d.pendingKyc}
          value={formatNumber(s.pendingKyc, 0)}
          hint={<Link href="/admin/kyc" className={link}>{d.review}</Link>}
          icon={<BadgeCheck />}
        />
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader title={d.payments30d} />
          <CardBody>
            <AdminChart kind="line" money title={d.payments30d} labelHeader={t.admin.common.date} data={s.payments30d.map((p) => ({ label: p.day, value: p.value }))} />
          </CardBody>
        </Card>
        <Card>
          <CardHeader title={d.newUsers30d} />
          <CardBody>
            <AdminChart kind="line" title={d.newUsers30d} labelHeader={t.admin.common.date} data={s.newUsers.map((p) => ({ label: p.day, value: p.value }))} />
          </CardBody>
        </Card>
        <Card>
          <CardHeader title={d.revenueByPurpose} />
          <CardBody>
            <AdminChart
              kind="hbar"
              money
              title={d.revenueByPurpose}
              labelHeader={t.admin.tx.purpose}
              data={schema.paymentPurpose.enumValues.map((p) => ({ label: t.admin.purposes[p], value: s.revenueByPurpose[p] }))}
            />
          </CardBody>
        </Card>
        <Card>
          <CardHeader title={d.usersByRole} />
          <CardBody>
            <AdminChart
              kind="hbar"
              title={d.usersByRole}
              labelHeader={t.admin.users.role}
              data={schema.userRole.enumValues.map((r) => ({ label: t.common.roles[r], value: s.usersByRole[r] }))}
            />
          </CardBody>
        </Card>
        <Card>
          <CardHeader title={d.listingsByStatus} />
          <CardBody>
            <AdminChart
              kind="bar"
              title={d.listingsByStatus}
              labelHeader={t.admin.users.status}
              data={schema.propertyStatus.enumValues.map((st) => ({ label: t.common.status[st], value: s.listingsByStatus[st] }))}
            />
          </CardBody>
        </Card>
        <Card>
          <CardHeader title={d.dealsFunnel} />
          <CardBody>
            <AdminChart
              kind="hbar"
              title={d.dealsFunnel}
              labelHeader={t.admin.users.status}
              data={schema.dealStatus.enumValues.map((st) => ({ label: t.admin.dealStatus[st], value: s.dealsByStatus[st] }))}
            />
          </CardBody>
        </Card>
      </div>
    </>
  )
}
