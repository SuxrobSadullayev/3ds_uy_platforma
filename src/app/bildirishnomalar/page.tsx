import type { Metadata } from 'next'
import Link from 'next/link'
import { MarkAllReadButton, MarkReadButton } from '@/components/buyer/notification-actions'
import { Badge } from '@/components/ui/badge'
import { ButtonLink } from '@/components/ui/button'
import { Card, EmptyState, PageHeader } from '@/components/ui/card'
import { requirePageUser } from '@/lib/auth/rbac'
import { cn } from '@/lib/cn'
import { fmt, formatDateTime } from '@/lib/format'
import { getLocale, getT } from '@/lib/i18n/server'
import { openNotification } from '@/server/notifications/actions'
import { listNotifications } from '@/server/notifications/queries'

export const metadata: Metadata = { title: 'Bildirishnomalar', robots: { index: false } }
export const dynamic = 'force-dynamic'

export default async function NotificationsPage({ searchParams }: { searchParams: Promise<{ page?: string; filter?: string }> }) {
  const user = await requirePageUser()
  const sp = await searchParams
  const unreadOnly = sp.filter === 'unread'
  const requested = Number.parseInt(sp.page ?? '1', 10)
  const page = Number.isFinite(requested) && requested > 0 ? Math.min(requested, 10_000) : 1
  const [t, locale, data] = await Promise.all([getT(), getLocale(), listNotifications(user.id, page, { unreadOnly })])
  const n = t.buyer.notifications
  const href = (p: number, unread = unreadOnly) => {
    const q = new URLSearchParams()
    if (unread) q.set('filter', 'unread')
    if (p > 1) q.set('page', String(p))
    const s = q.toString()
    return s ? `/bildirishnomalar?${s}` : '/bildirishnomalar'
  }
  const tab = (active: boolean) =>
    cn('rounded-lg px-3 py-1.5 text-sm font-medium', active ? 'bg-brand-600 text-white' : 'text-muted hover:bg-surface-2 hover:text-fg')

  return (
    <div className="mx-auto w-full max-w-4xl px-4 py-6 sm:py-8">
      <PageHeader
        title={n.title}
        description={data.unread > 0 ? fmt(n.unreadCount, { n: data.unread }) : n.subtitle}
        actions={data.unread > 0 ? <MarkAllReadButton /> : undefined}
      />
      <nav aria-label={n.title} className="mb-4 flex gap-2">
        <Link href={href(1, false)} className={tab(!unreadOnly)} aria-current={!unreadOnly ? 'page' : undefined}>
          {n.all}
        </Link>
        <Link href={href(1, true)} className={tab(unreadOnly)} aria-current={unreadOnly ? 'page' : undefined}>
          {n.unreadOnly}
        </Link>
      </nav>

      {data.items.length === 0 ? (
        <EmptyState title={n.empty} text={n.emptyText} />
      ) : (
        <Card>
          <ul className="divide-y divide-border">
            {data.items.map((item) => (
              <li key={item.id} className={cn('flex flex-col gap-2 px-5 py-4 sm:flex-row sm:items-start sm:justify-between', !item.readAt && 'bg-brand-50/40 dark:bg-brand-900/30')}>
                <div className="min-w-0">
                  <p className="flex flex-wrap items-center gap-2 font-medium">
                    {item.title}
                    {!item.readAt ? <Badge tone="brand">{n.newBadge}</Badge> : null}
                  </p>
                  <p className="mt-0.5 text-sm text-muted">{item.body}</p>
                  <time dateTime={item.createdAt.toISOString()} className="mt-1 block text-xs text-muted">
                    {formatDateTime(item.createdAt, locale)}
                  </time>
                </div>
                <div className="flex shrink-0 gap-2">
                  {item.link ? (
                    <form action={openNotification.bind(null, item.id)}>
                      <button type="submit" className="h-8 rounded-lg bg-brand-600 px-3 text-sm font-medium text-white hover:bg-brand-700">
                        {n.open}
                      </button>
                    </form>
                  ) : null}
                  {!item.readAt ? <MarkReadButton id={item.id} /> : null}
                </div>
              </li>
            ))}
          </ul>
        </Card>
      )}

      {data.pageCount > 1 ? (
        <nav aria-label={n.pagination} className="mt-6 flex items-center justify-center gap-3">
          {page > 1 ? (
            <ButtonLink href={href(page - 1)} variant="outline" size="sm">
              {n.prev}
            </ButtonLink>
          ) : null}
          <span className="text-sm text-muted">{fmt(n.pageOf, { page, total: data.pageCount })}</span>
          {page < data.pageCount ? (
            <ButtonLink href={href(page + 1)} variant="outline" size="sm">
              {n.next}
            </ButtonLink>
          ) : null}
        </nav>
      ) : null}
    </div>
  )
}
