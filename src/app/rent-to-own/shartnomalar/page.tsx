import { R2oAgreementList } from '@/components/r2o/agreement-list'
import { PageHeader } from '@/components/ui/card'
import { requirePageUser } from '@/lib/auth/rbac'
import { getT } from '@/lib/i18n/server'
import { sellerAgreements } from '@/server/r2o/queries'

export const metadata = { title: 'Rent-to-Own shartnomalari' }

export default async function SellerAgreementsPage() {
  const user = await requirePageUser()
  const [t, rows] = await Promise.all([getT(), sellerAgreements(user.id)])
  return (
    <div className="mx-auto w-full max-w-6xl px-4 py-8">
      <PageHeader title={t.r2o.list.sellerTitle} description={t.r2o.list.sellerSubtitle} />
      <R2oAgreementList rows={rows} perspective="seller" />
    </div>
  )
}
