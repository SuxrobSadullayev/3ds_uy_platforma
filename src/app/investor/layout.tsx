import type { ReactNode } from 'react'
import { CabinetNav } from '@/components/layout/cabinet-nav'
import { requirePageUser } from '@/lib/auth/rbac'
import { getT } from '@/lib/i18n/server'

export default async function InvestorLayout({ children }: { children: ReactNode }) {
  const [, t] = await Promise.all([requirePageUser('investor'), getT()])
  const n = t.investor.nav
  return (
    <div className="mx-auto w-full max-w-7xl px-4 py-8">
      <CabinetNav
        items={[
          { href: '/investor', label: n.portfolio },
          { href: '/investor/bozor', label: n.market },
          { href: '/investor/kuzatuv', label: n.watchlist },
          { href: '/investor/roi', label: n.roi },
          { href: '/investor/fraksional', label: n.fractional },
        ]}
      />
      {children}
    </div>
  )
}
