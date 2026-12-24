import type { Metadata } from 'next'
import { OfferingForm } from '@/components/investor/offering-form'
import { Card, CardBody, PageHeader } from '@/components/ui/card'
import { requirePageUser } from '@/lib/auth/rbac'
import { getT } from '@/lib/i18n/server'
import { offerableProperties } from '@/server/investor/queries'

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getT()).investor.fractional.form.title }
}

export default async function NewOfferingPage() {
  await requirePageUser('super_admin')
  const [t, properties] = await Promise.all([getT(), offerableProperties()])
  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader title={t.investor.fractional.form.title} description={t.investor.fractional.form.subtitle} />
      <Card>
        <CardBody>
          <OfferingForm properties={properties} />
        </CardBody>
      </Card>
    </div>
  )
}
