import { AuctionForm } from '@/components/operator/auction-form'
import { PageHeader } from '@/components/ui/card'
import { requirePageUser } from '@/lib/auth/rbac'
import { utcToTashkentLocal } from '@/lib/auction/rules'
import { getT } from '@/lib/i18n/server'
import { listAuctionableProperties } from '@/server/auctions/queries'

export const dynamic = 'force-dynamic'

export default async function NewAuctionPage() {
  await requirePageUser('state_operator')
  const [t, properties] = await Promise.all([getT(), listAuctionableProperties()])
  // Sensible defaults: starts tomorrow 10:00, runs 2 hours (Tashkent time).
  const start = new Date()
  start.setUTCDate(start.getUTCDate() + 1)
  start.setUTCHours(5, 0, 0, 0)
  const end = new Date(start.getTime() + 2 * 3600 * 1000)
  return (
    <>
      <PageHeader title={t.operator.form.createTitle} description={t.operator.form.createSubtitle} />
      <AuctionForm
        properties={properties}
        initial={{
          title: '',
          description: '',
          lotNumber: '',
          type: 'open',
          propertyId: '',
          startingPrice: '',
          minIncrement: '',
          depositAmount: '',
          participationFee: '0',
          startsAt: utcToTashkentLocal(start),
          endsAt: utcToTashkentLocal(end),
          antiSnipingSeconds: '120',
        }}
      />
    </>
  )
}
