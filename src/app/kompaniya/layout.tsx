import type { Metadata } from 'next'
import type { ReactNode } from 'react'
import { CabinetNav } from '@/components/layout/cabinet-nav'
import { OrgGate } from '@/components/company/org-gate'
import { getT } from '@/lib/i18n/server'
import { getCompanyPage } from '@/server/company/context'

export const metadata: Metadata = { title: { default: 'Kompaniya kabineti', template: '%s · 3D MULK' }, robots: { index: false } }

export default async function CompanyLayout({ children }: { children: ReactNode }) {
  const { orgState } = await getCompanyPage()
  const t = await getT()
  const n = t.company.nav
  return (
    <div className="mx-auto w-full max-w-7xl px-4 py-6 sm:py-8">
      <CabinetNav
        items={[
          { href: '/kompaniya', label: n.dashboard },
          { href: '/kompaniya/elonlar', label: n.listings },
          { href: '/kompaniya/elonlar/yangi', label: n.newListing },
          { href: '/kompaniya/uchrashuvlar', label: n.appointments },
          { href: '/xabarlar', label: n.messages },
          { href: '/bitimlar', label: n.deals },
          { href: '/kompaniya/tarif', label: n.plan },
        ]}
      />
      {orgState !== 'active' ? <OrgGate status={orgState} t={t.company.org} /> : null}
      {children}
    </div>
  )
}
