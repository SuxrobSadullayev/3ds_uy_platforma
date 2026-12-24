import { StaffForm } from '@/components/admin/staff-form'
import { Card, CardBody, PageHeader } from '@/components/ui/card'
import { requirePageUser } from '@/lib/auth/rbac'
import { getT } from '@/lib/i18n/server'

export default async function NewStaffPage() {
  await requirePageUser('super_admin')
  const t = await getT()
  return (
    <div className="max-w-xl">
      <PageHeader title={t.admin.users.createTitle} description={t.admin.users.createSubtitle} />
      <Card>
        <CardBody>
          <StaffForm />
        </CardBody>
      </Card>
    </div>
  )
}
