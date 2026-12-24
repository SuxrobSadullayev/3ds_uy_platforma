import { notFound } from 'next/navigation'
import { ListingStatusBadge } from '@/components/company/status-badge'
import { ListingWizard } from '@/components/company/listing-wizard'
import { PageHeader } from '@/components/ui/card'
import { propertyToFormValues, WIZARD_STEPS } from '@/lib/company/listing-schema'
import { getT } from '@/lib/i18n/server'
import { getCompanyPage } from '@/server/company/context'
import { getListingForEdit } from '@/server/company/queries'

export const metadata = { title: "E'lonni tahrirlash" }

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export default async function EditListingPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>
  searchParams: Promise<{ step?: string; saved?: string }>
}) {
  const { user, orgState } = await getCompanyPage()
  const [{ id }, sp, t] = await Promise.all([params, searchParams, getT()])
  if (!UUID.test(id)) notFound()
  const data = await getListingForEdit(user.id, id)
  if (!data) notFound()
  const { property, media } = data
  const step = WIZARD_STEPS.find((s) => s === sp.step)
  return (
    <>
      <PageHeader
        title={t.company.wizard.editTitle}
        description={
          <span className="inline-flex flex-wrap items-center gap-2">
            <span className="line-clamp-1">{property.title}</span>
            <ListingStatusBadge status={property.status} label={t.common.status[property.status]} />
          </span>
        }
      />
      <ListingWizard
        propertyId={property.id}
        status={property.status}
        moderationNote={property.moderationNote}
        initialValues={propertyToFormValues(property)}
        media={media}
        initialStep={step}
        canWrite={orgState === 'active' && property.status !== 'sold'}
        justSaved={sp.saved === '1'}
      />
    </>
  )
}
