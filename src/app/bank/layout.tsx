import type { ReactNode } from 'react'
import { BankOrgNotice } from '@/components/bank/org-notice'
import { CabinetNav } from '@/components/layout/cabinet-nav'
import { requirePageUser } from '@/lib/auth/rbac'
import { getT } from '@/lib/i18n/server'
import { getBankOrg } from '@/server/bank/queries'

export default async function BankLayout({ children }: { children: ReactNode }) {
  const user = await requirePageUser('bank')
  const [t, org] = await Promise.all([getT(), getBankOrg(user)])
  const n = t.bank.nav
  const active = org?.status === 'active'
  return (
    <div className="mx-auto w-full max-w-7xl px-4 py-8">
      <p className="mb-2 text-sm font-medium text-muted">
        {t.bank.cabinet}
        {org ? ` · ${org.name}` : ''}
      </p>
      {active ? (
        <>
          <CabinetNav
            items={[
              { href: '/bank', label: n.dashboard },
              { href: '/bank/arizalar', label: n.applications },
              { href: '/bank/mahsulotlar', label: n.products },
              { href: '/bank/hisobot', label: n.reports },
            ]}
          />
          {children}
        </>
      ) : (
        <BankOrgNotice org={org} t={t} />
      )}
    </div>
  )
}
