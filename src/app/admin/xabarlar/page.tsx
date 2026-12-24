import { BroadcastForm } from '@/components/admin/broadcast-form'
import { Card, CardBody, PageHeader } from '@/components/ui/card'
import { requirePageUser } from '@/lib/auth/rbac'
import { getT } from '@/lib/i18n/server'

export default async function AdminBroadcast() {
  await requirePageUser('super_admin')
  const t = await getT()
  return (
    <div className="max-w-2xl">
      <PageHeader title={t.admin.broadcast.title} description={t.admin.broadcast.subtitle} />
      <Card>
        <CardBody>
          <BroadcastForm />
        </CardBody>
      </Card>
    </div>
  )
}
