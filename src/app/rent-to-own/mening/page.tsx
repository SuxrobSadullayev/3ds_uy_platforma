import { R2oAgreementList } from '@/components/r2o/agreement-list'
import { PageHeader } from '@/components/ui/card'
import { requirePageUser } from '@/lib/auth/rbac'
import { getT } from '@/lib/i18n/server'
import { tenantAgreements } from '@/server/r2o/queries'

export const metadata = { title: 'Mening Rent-to-Own shartnomalarim' }

export default async function TenantAgreementsPage() {
  const user = await requirePageUser()
  const [t, rows] = await Promise.all([getT(), tenantAgreements(user.id)])
  return (
    <div className="mx-auto w-full max-w-6xl px-4 py-8">
      <PageHeader title={t.r2o.list.tenantTitle} description={t.r2o.list.tenantSubtitle} />
      <R2oAgreementList rows={rows} perspective="tenant" />
    </div>
  )
}
