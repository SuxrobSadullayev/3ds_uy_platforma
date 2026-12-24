import type { ReactNode } from 'react'
import { CabinetNav } from '@/components/layout/cabinet-nav'
import { requirePageUser } from '@/lib/auth/rbac'
import { getT } from '@/lib/i18n/server'

export const metadata = { title: 'Super Admin', robots: { index: false, follow: false } }

export default async function AdminLayout({ children }: { children: ReactNode }) {
  await requirePageUser('super_admin')
  const t = await getT()
  const n = t.admin.nav
  return (
    <div className="mx-auto w-full max-w-7xl px-4 py-8">
      <p className="mb-2 text-sm font-medium text-muted">{t.admin.cabinet}</p>
      <CabinetNav
        items={[
          { href: '/admin', label: n.dashboard },
          { href: '/admin/foydalanuvchilar', label: n.users },
          { href: '/admin/tashkilotlar', label: n.orgs },
          { href: '/admin/moderatsiya', label: n.moderation },
          { href: '/admin/kyc', label: n.kyc },
          { href: '/admin/tranzaksiyalar', label: n.transactions },
          { href: '/davlat-operator', label: n.auctions },
          { href: '/admin/sozlamalar', label: n.settings },
          { href: '/admin/audit', label: n.audit },
          { href: '/admin/xabarlar', label: n.broadcast },
          { href: '/admin/hisobotlar', label: n.reports },
        ]}
      />
      {children}
    </div>
  )
}
