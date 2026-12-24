import Link from 'next/link'
import { AppointmentStatusBadge } from '@/components/buyer/appointment-status-badge'
import { CancelAppointmentButton } from '@/components/buyer/cancel-appointment-button'
import { ButtonLink } from '@/components/ui/button'
import { Card, CardHeader, EmptyState, PageHeader } from '@/components/ui/card'
import { Table, Td, Th } from '@/components/ui/table'
import { requirePageUser } from '@/lib/auth/rbac'
import { formatDateTime } from '@/lib/format'
import { getLocale, getT } from '@/lib/i18n/server'
import { listMyAppointments, type AppointmentRow } from '@/server/buyer/queries'

export const metadata = { title: 'Uchrashuvlar' }

export default async function BuyerAppointmentsPage() {
  const user = await requirePageUser('buyer')
  const [t, locale, { upcoming, past }] = await Promise.all([getT(), getLocale(), listMyAppointments(user.id)])
  const a = t.buyer.appointments

  const table = (list: AppointmentRow[], cancellable: boolean) => (
    <Table>
      <thead>
        <tr>
          <Th>{a.property}</Th>
          <Th>{a.when}</Th>
          <Th>{a.host}</Th>
          <Th>{a.status}</Th>
          {cancellable ? <Th>{a.actions}</Th> : null}
        </tr>
      </thead>
      <tbody>
        {list.map((r) => (
          <tr key={r.id}>
            <Td>
              <Link href={`/mulklar/${r.propertyId}`} className="font-medium hover:underline">
                {r.propertyTitle}
              </Link>
              <p className="text-xs text-muted">
                {r.propertyDistrict}, {r.propertyRegion}
              </p>
              {r.note ? <p className="mt-1 text-xs text-muted">{`${a.note}: ${r.note}`}</p> : null}
            </Td>
            <Td className="whitespace-nowrap tabular-nums">
              <time dateTime={r.scheduledAt.toISOString()}>{formatDateTime(r.scheduledAt, locale)}</time>
            </Td>
            <Td>{r.hostName}</Td>
            <Td>
              <AppointmentStatusBadge status={r.status} label={a.statuses[r.status]} />
            </Td>
            {cancellable ? (
              <Td>
                <CancelAppointmentButton id={r.id} />
              </Td>
            ) : null}
          </tr>
        ))}
      </tbody>
    </Table>
  )

  return (
    <>
      <PageHeader title={a.title} description={a.subtitle} />
      {upcoming.length + past.length === 0 ? (
        <EmptyState title={a.empty} text={a.emptyText} action={<ButtonLink href="/mulklar">{t.buyer.dashboard.browseCatalog}</ButtonLink>} />
      ) : (
        <div className="flex flex-col gap-6">
          {upcoming.length > 0 ? (
            <Card>
              <CardHeader title={a.upcoming} />
              {table(upcoming, true)}
            </Card>
          ) : null}
          {past.length > 0 ? (
            <Card>
              <CardHeader title={a.past} />
              {table(past, false)}
            </Card>
          ) : null}
        </div>
      )}
    </>
  )
}
