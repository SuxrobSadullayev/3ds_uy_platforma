import type { Metadata } from 'next'
import { HoldingForm } from '@/components/investor/holding-form'
import { Card, CardBody, PageHeader } from '@/components/ui/card'
import { requirePageUser } from '@/lib/auth/rbac'
import { getT } from '@/lib/i18n/server'
import { purchasedProperties } from '@/server/investor/queries'

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getT()).investor.holdingForm.titleNew }
}

export default async function NewHoldingPage() {
  const user = await requirePageUser('investor')
  const [t, purchased] = await Promise.all([getT(), purchasedProperties(user.id)])
  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader title={t.investor.holdingForm.titleNew} />
      <Card>
        <CardBody>
          <HoldingForm purchased={purchased} />
        </CardBody>
      </Card>
    </div>
  )
}
