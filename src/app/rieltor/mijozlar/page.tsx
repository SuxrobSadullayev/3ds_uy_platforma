import Link from 'next/link'
import { ClientForm } from '@/components/realtor/client-form'
import { CLIENT_STATUS_TONE } from '@/components/realtor/tones'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardBody, EmptyState, PageHeader } from '@/components/ui/card'
import { Input, Label, Select } from '@/components/ui/form'
import { Table, Td, Th } from '@/components/ui/table'
import { requirePageUser } from '@/lib/auth/rbac'
import { formatDate, formatMoney, formatPhone } from '@/lib/format'
import { getLocale, getT } from '@/lib/i18n/server'
import { listClients, type ClientStatus } from '@/server/realtor/queries'

export const metadata = { title: 'Mijozlar' }

const STATUSES: ClientStatus[] = ['lead', 'active', 'won', 'lost']

export default async function ClientsPage({ searchParams }: { searchParams: Promise<{ status?: string; q?: string }> }) {
  const user = await requirePageUser('realtor')
  const sp = await searchParams
  const status = STATUSES.find((s) => s === sp.status)
  const q = sp.q?.trim().slice(0, 100) || undefined
  const [t, locale, clients] = await Promise.all([getT(), getLocale(), listClients(user.id, { status, q })])
  const r = t.realtor
  return (
    <>
      <PageHeader title={r.clients.title} description={r.clients.subtitle} />
      <details className="mb-6 rounded-card border border-border bg-surface" open={clients.length === 0 && !status && !q}>
        <summary className="cursor-pointer px-5 py-4 font-medium">{r.clients.add}</summary>
        <div className="border-t border-border p-5">
          <ClientForm />
        </div>
      </details>
      <form className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-end" role="search">
        <div className="flex flex-1 flex-col gap-1.5">
          <Label htmlFor="cq">{r.clients.search}</Label>
          <Input id="cq" name="q" defaultValue={q} type="search" />
        </div>
        <div className="flex flex-col gap-1.5 sm:w-48">
          <Label htmlFor="cs">{r.clients.status}</Label>
          <Select id="cs" name="status" defaultValue={status ?? ''}>
            <option value="">{r.clients.allStatuses}</option>
            {STATUSES.map((s) => (
              <option key={s} value={s}>
                {r.status[s]}
              </option>
            ))}
          </Select>
        </div>
        <Button type="submit" variant="outline">
          {t.common.actions.filter}
        </Button>
      </form>
      {clients.length === 0 ? (
        <EmptyState title={r.clients.empty} text={r.clients.emptyText} />
      ) : (
        <Card>
          <CardBody className="p-0">
            <Table>
              <thead>
                <tr>
                  <Th>{r.clients.name}</Th>
                  <Th>{r.clients.phone}</Th>
                  <Th className="hidden md:table-cell">{r.clients.budget}</Th>
                  <Th>{r.clients.status}</Th>
                  <Th className="hidden sm:table-cell">{r.clients.updated}</Th>
                </tr>
              </thead>
              <tbody>
                {clients.map((c) => (
                  <tr key={c.id}>
                    <Td>
                      <Link href={`/rieltor/mijozlar/${c.id}`} className="font-medium text-brand-600 hover:underline dark:text-brand-200">
                        {c.fullName}
                      </Link>
                      {c.interests ? <p className="line-clamp-1 text-xs text-muted">{c.interests}</p> : null}
                    </Td>
                    <Td className="whitespace-nowrap">{c.phone ? <a href={`tel:${c.phone}`}>{formatPhone(c.phone)}</a> : '—'}</Td>
                    <Td className="hidden whitespace-nowrap md:table-cell">{c.budget ? formatMoney(c.budget, locale) : '—'}</Td>
                    <Td>
                      <Badge tone={CLIENT_STATUS_TONE[c.status]}>{r.status[c.status]}</Badge>
                    </Td>
                    <Td className="hidden whitespace-nowrap text-muted sm:table-cell">{formatDate(c.updatedAt, locale)}</Td>
                  </tr>
                ))}
              </tbody>
            </Table>
          </CardBody>
        </Card>
      )}
    </>
  )
}
