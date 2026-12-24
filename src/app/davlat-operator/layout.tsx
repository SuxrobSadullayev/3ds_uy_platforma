import type { Metadata } from 'next'
import type { ReactNode } from 'react'
import { CabinetNav } from '@/components/layout/cabinet-nav'
import { requirePageUser } from '@/lib/auth/rbac'
import { getT } from '@/lib/i18n/server'

export async function generateMetadata(): Promise<Metadata> {
  const t = await getT()
  return { title: t.operator.meta.title, robots: { index: false } }
}

export default async function OperatorLayout({ children }: { children: ReactNode }) {
  await requirePageUser('state_operator')
  const t = await getT()
  const n = t.operator.nav
  return (
    <div className="mx-auto w-full max-w-7xl px-4 py-8">
      <CabinetNav
        items={[
          { href: '/davlat-operator', label: n.dashboard },
          { href: '/davlat-operator/auktsionlar', label: n.auctions },
          { href: '/davlat-operator/yangi', label: n.create },
          { href: '/davlat-operator/hisobotlar', label: n.reports },
        ]}
      />
      {children}
    </div>
  )
}
