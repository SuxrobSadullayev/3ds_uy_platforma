import { notFound, redirect } from 'next/navigation'
import { AuctionForm } from '@/components/operator/auction-form'
import { PageHeader } from '@/components/ui/card'
import { requirePageUser } from '@/lib/auth/rbac'
import { utcToTashkentLocal } from '@/lib/auction/rules'
import { getT } from '@/lib/i18n/server'
import { uuid } from '@/lib/validation/common'
import { getManagedAuction, listAuctionableProperties } from '@/server/auctions/queries'

export const dynamic = 'force-dynamic'

export default async function EditAuctionPage({ params }: { params: Promise<{ id: string }> }) {
  const user = await requirePageUser('state_operator')
  const { id } = await params
  if (!uuid.safeParse(id).success) notFound()
  const a = await getManagedAuction(id, user)
  if (!a) notFound()
  if (a.status !== 'draft') redirect(`/davlat-operator/auktsionlar/${a.id}`)
  const [t, properties] = await Promise.all([getT(), listAuctionableProperties(a.id)])
  return (
    <>
      <PageHeader title={t.operator.form.editTitle} description={a.title} />
      <AuctionForm
        properties={properties}
        initial={{
          id: a.id,
          title: a.title,
          description: a.description,
          lotNumber: a.lotNumber,
          type: a.type,
          propertyId: a.propertyId ?? '',
          startingPrice: String(a.startingPrice),
          minIncrement: String(a.minIncrement),
          depositAmount: String(a.depositAmount),
          participationFee: String(a.participationFee),
          startsAt: utcToTashkentLocal(a.startsAt),
          endsAt: utcToTashkentLocal(a.endsAt),
          antiSnipingSeconds: String(a.antiSnipingSeconds),
        }}
      />
    </>
  )
}
