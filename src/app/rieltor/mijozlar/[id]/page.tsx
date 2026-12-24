import { ArrowLeft } from 'lucide-react'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { ActionButton } from '@/components/realtor/action-button'
import { ClientForm } from '@/components/realtor/client-form'
import { InteractionForm } from '@/components/realtor/interaction-form'
import { CLIENT_STATUS_TONE } from '@/components/realtor/tones'
import { Badge } from '@/components/ui/badge'
import { Card, CardBody, CardHeader, EmptyState } from '@/components/ui/card'
import { requirePageUser } from '@/lib/auth/rbac'
import { formatDateTime, formatPhone } from '@/lib/format'
import { getLocale, getT } from '@/lib/i18n/server'
import { toTashkentLocalInput } from '@/lib/realtor/calendar'
import { uuid } from '@/lib/validation/common'
import { deleteClient, deleteInteraction, setInteractionDone } from '@/server/realtor/actions'
import { getClient } from '@/server/realtor/queries'

export const metadata = { title: 'Mijoz' }

/** Request time; kept outside the component body (render purity rule). */
function requestTime(): number {
  return Date.now()
}

export default async function ClientPage({ params }: { params: Promise<{ id: string }> }) {
  const user = await requirePageUser('realtor')
  const { id } = await params
  if (!uuid.safeParse(id).success) notFound()
  const [t, locale, data] = await Promise.all([getT(), getLocale(), getClient(user.id, id)])
  if (!data) notFound()
  const { client, interactions } = data
  const r = t.realtor
  const now = requestTime()
  // Default for "plan next": tomorrow at the current time.
  const defaultAt = toTashkentLocalInput(new Date(now + 24 * 3600 * 1000))
  return (
    <>
      <Link href="/rieltor/mijozlar" className="mb-4 inline-flex items-center gap-1 text-sm text-muted hover:text-fg">
        <ArrowLeft className="size-4" aria-hidden />
        {r.clients.back}
      </Link>
      <div className="mb-6 flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">{client.fullName}</h1>
          <p className="mt-1 flex flex-wrap items-center gap-2 text-sm text-muted">
            <Badge tone={CLIENT_STATUS_TONE[client.status]}>{r.status[client.status]}</Badge>
            {client.phone ? <a href={`tel:${client.phone}`}>{formatPhone(client.phone)}</a> : null}
            {client.email ? <a href={`mailto:${client.email}`}>{client.email}</a> : null}
          </p>
        </div>
        <ActionButton action={deleteClient} input={{ id: client.id }} confirm={r.clients.deleteConfirm} redirectTo="/rieltor/mijozlar" variant="outline" size="sm">
          {r.clients.delete}
        </ActionButton>
      </div>
      <div className="grid gap-6 lg:grid-cols-[1fr_24rem]">
        <div className="flex flex-col gap-6">
          <Card>
            <CardHeader title={r.interactions.add} description={r.interactions.addHint} />
            <CardBody>
              <InteractionForm clientId={client.id} defaultAt={defaultAt} />
            </CardBody>
          </Card>
          <Card>
            <CardHeader title={r.interactions.title} />
            <CardBody>
              {interactions.length === 0 ? (
                <EmptyState title={r.interactions.empty} />
              ) : (
                <ol className="flex flex-col gap-4">
                  {interactions.map((i) => {
                    const future = i.scheduledAt.getTime() > now
                    return (
                      <li key={i.id} className="rounded-lg border border-border p-4">
                        <div className="flex flex-wrap items-center gap-2 text-sm">
                          <Badge tone="brand">{r.kinds[i.kind]}</Badge>
                          {i.done ? <Badge tone="success">{r.interactions.done}</Badge> : future ? <Badge tone="warning">{r.interactions.planned}</Badge> : null}
                          <time dateTime={i.scheduledAt.toISOString()} className="tabular-nums text-muted">
                            {formatDateTime(i.scheduledAt, locale)}
                          </time>
                        </div>
                        <p className="mt-2 whitespace-pre-line text-sm">{i.note}</p>
                        <div className="mt-2 flex flex-wrap gap-2">
                          <ActionButton action={setInteractionDone} input={{ id: i.id, done: !i.done }} variant="ghost" size="sm">
                            {i.done ? r.interactions.markUndone : r.interactions.markDone}
                          </ActionButton>
                          <ActionButton action={deleteInteraction} input={{ id: i.id }} confirm={r.interactions.deleteConfirm} variant="ghost" size="sm">
                            {r.interactions.delete}
                          </ActionButton>
                        </div>
                      </li>
                    )
                  })}
                </ol>
              )}
            </CardBody>
          </Card>
        </div>
        <Card className="h-fit">
          <CardHeader title={r.clients.edit} />
          <CardBody>
            <ClientForm client={client} />
          </CardBody>
        </Card>
      </div>
    </>
  )
}
