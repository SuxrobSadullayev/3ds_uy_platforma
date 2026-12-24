import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { HoldingForm } from '@/components/investor/holding-form'
import { Card, CardBody, PageHeader } from '@/components/ui/card'
import { requirePageUser } from '@/lib/auth/rbac'
import { getT } from '@/lib/i18n/server'
import { uuid } from '@/lib/validation/common'
import { getHolding, purchasedProperties } from '@/server/investor/queries'

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getT()).investor.holdingForm.titleEdit }
}

export default async function EditHoldingPage({ params }: { params: Promise<{ id: string }> }) {
  const user = await requirePageUser('investor')
  const { id } = await params
  if (!uuid.safeParse(id).success) notFound()
  const [t, holding, purchased] = await Promise.all([getT(), getHolding(user.id, id), purchasedProperties(user.id)])
  if (!holding) notFound()
  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader title={t.investor.holdingForm.titleEdit} />
      <Card>
        <CardBody>
          <HoldingForm
            purchased={purchased}
            defaults={{
              id: holding.id,
              propertyId: holding.propertyId,
              title: holding.title,
              region: holding.region,
              district: holding.district,
              areaM2: holding.areaM2,
              type: holding.details?.type,
              rooms: holding.details?.rooms,
              floor: holding.details?.floor,
              totalFloors: holding.details?.totalFloors,
              yearBuilt: holding.details?.yearBuilt,
              purchasePrice: holding.purchasePrice,
              purchaseDate: holding.purchaseDate,
              expenses: holding.expenses,
              sharePercent: holding.sharePercent,
            }}
          />
        </CardBody>
      </Card>
    </div>
  )
}
