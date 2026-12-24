import type { Metadata } from 'next'
import { notFound, redirect } from 'next/navigation'
import { ResaleForm } from '@/components/investor/resale-form'
import { Card, CardBody, PageHeader } from '@/components/ui/card'
import { requirePageUser } from '@/lib/auth/rbac'
import { getDb, schema } from '@/lib/db'
import { eq } from 'drizzle-orm'
import { fmt, formatMoney } from '@/lib/format'
import { getLocale, getT } from '@/lib/i18n/server'
import { uuid } from '@/lib/validation/common'
import { estimate } from '@/server/avm/service'
import { getHolding } from '@/server/investor/queries'

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getT()).investor.resale.title }
}

export default async function ResalePage({ params }: { params: Promise<{ id: string }> }) {
  const user = await requirePageUser('investor')
  const { id } = await params
  if (!uuid.safeParse(id).success) notFound()
  const [t, locale, holding] = await Promise.all([getT(), getLocale(), getHolding(user.id, id)])
  if (!holding) notFound()
  if (holding.resaleListed) redirect('/investor')

  // Prefill from the linked platform property or the manual valuation details.
  const [linked] = holding.propertyId
    ? await getDb()
        .select({ type: schema.properties.type, rooms: schema.properties.rooms, floor: schema.properties.floor, totalFloors: schema.properties.totalFloors, yearBuilt: schema.properties.yearBuilt })
        .from(schema.properties)
        .where(eq(schema.properties.id, holding.propertyId))
        .limit(1)
    : []
  const subject = linked ?? holding.details
  const valuation = subject ? await estimate({ ...subject, region: holding.region, district: holding.district, areaM2: holding.areaM2, excludeId: holding.propertyId ?? undefined }) : null
  const wholePrice = valuation?.ok ? valuation.estimate : null
  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader title={t.investor.resale.title} description={t.investor.resale.subtitle} />
      <Card>
        <CardBody className="flex flex-col gap-4">
          {wholePrice ? <p className="rounded-lg bg-surface-2 px-3 py-2 text-sm">{fmt(t.investor.resale.suggested, { value: formatMoney(wholePrice, locale) })}</p> : null}
          <ResaleForm
            holdingId={holding.id}
            defaults={{ type: subject?.type ?? 'apartment', title: holding.title, areaM2: holding.areaM2, rooms: subject?.rooms ?? null, price: wholePrice }}
          />
        </CardBody>
      </Card>
    </div>
  )
}
