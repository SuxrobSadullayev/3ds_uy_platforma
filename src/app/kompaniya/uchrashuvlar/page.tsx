import Link from 'next/link'
import { AppointmentActions } from '@/components/company/appointment-actions'
import { AppointmentStatusBadge } from '@/components/company/status-badge'
import { Card, EmptyState, PageHeader } from '@/components/ui/card'
import { Table, Td, Th } from '@/components/ui/table'
import { formatDateTime, formatPhone } from '@/lib/format'
import { getLocale, getT } from '@/lib/i18n/server'
import { getCompanyPage } from '@/server/company/context'
import { listAppointments } from '@/server/company/queries'

export const metadata = { title: 'Uchrashuvlar' }

export default async function CompanyAppointmentsPage() {
  const { user } = await getCompanyPage()
  const [t, locale, rows] = await Promise.all([getT(), getLocale(), listAppointments(user.id)])
  const a = t.company.appointments
  return (
    <>
      <PageHeader title={a.title} description={a.description} />
      {rows.length === 0 ? (
        <EmptyState title={a.empty} />
      ) : (
        <Card>
          <Table>
            <thead>
              <tr>
                <Th>{a.cols.when}</Th>
                <Th>{a.cols.property}</Th>
                <Th>{a.cols.requester}</Th>
                <Th>{a.cols.status}</Th>
                <Th className="hidden lg:table-cell">{a.cols.note}</Th>
                <Th className="text-right">{a.cols.actions}</Th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.id}>
                  <Td className="whitespace-nowrap tabular-nums">{formatDateTime(r.scheduledAt, locale)}</Td>
                  <Td>
                    <Link href={`/mulklar/${r.propertyId}`} className="line-clamp-2 hover:underline">
                      {r.propertyTitle}
                    </Link>
                  </Td>
                  <Td>
                    {r.requesterName}
                    {r.requesterPhone ? (
                      <a href={`tel:${r.requesterPhone}`} className="block text-xs text-brand-600 hover:underline dark:text-brand-200">
                        {formatPhone(r.requesterPhone)}
                      </a>
                    ) : null}
                  </Td>
                  <Td>
                    <AppointmentStatusBadge status={r.status} label={a.statuses[r.status]} />
                  </Td>
                  <Td className="hidden max-w-xs text-sm text-muted lg:table-cell">{r.note}</Td>
                  <Td className="text-right">
                    <AppointmentActions id={r.id} status={r.status} scheduledAt={r.scheduledAt.toISOString()} />
                  </Td>
                </tr>
              ))}
            </tbody>
          </Table>
        </Card>
      )}
    </>
  )
}
