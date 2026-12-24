import type { ReactNode } from 'react'
import { CabinetNav } from '@/components/layout/cabinet-nav'
import { requirePageUser } from '@/lib/auth/rbac'
import { getT } from '@/lib/i18n/server'

export default async function RealtorLayout({ children }: { children: ReactNode }) {
  await requirePageUser('realtor')
  const t = await getT()
  const n = t.realtor.nav
  return (
    <div className="mx-auto w-full max-w-7xl px-4 py-8">
      <p className="mb-2 text-sm font-medium text-muted">{t.realtor.cabinet}</p>
      <CabinetNav
        items={[
          { href: '/rieltor', label: n.dashboard },
          { href: '/rieltor/mijozlar', label: n.clients },
          { href: '/rieltor/taqvim', label: n.calendar },
          { href: '/rieltor/elonlar', label: n.listings },
          { href: '/bitimlar', label: n.deals },
          { href: '/rieltor/komissiya', label: n.commission },
          { href: '/rieltor/hisobot', label: n.reports },
        ]}
      />
      {children}
    </div>
  )
}
