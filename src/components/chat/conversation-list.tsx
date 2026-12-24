import { Building2, Paperclip } from 'lucide-react'
import Image from 'next/image'
import Link from 'next/link'
import { Badge } from '@/components/ui/badge'
import { cn } from '@/lib/cn'
import { fmt, formatDateTime, type Locale } from '@/lib/format'
import type { Dictionary } from '@/lib/i18n/dictionaries'
import { publicMediaUrl } from '@/lib/services/storage'
import type { ConversationListItem } from '@/server/chat/queries'

export function ConversationList({
  items,
  activeId,
  t,
  locale,
}: {
  items: ConversationListItem[]
  activeId?: string
  t: Dictionary
  locale: Locale
}) {
  const c = t.buyer.chat
  return (
    <ul className="flex flex-col divide-y divide-border">
      {items.map((conv) => {
        const active = conv.id === activeId
        const preview = conv.lastBody || (conv.lastHasAttachment ? c.attachment : '')
        return (
          <li key={conv.id}>
            <Link
              href={`/xabarlar/${conv.id}`}
              aria-current={active ? 'page' : undefined}
              className={cn('flex gap-3 px-4 py-3 hover:bg-surface-2', active && 'bg-surface-2')}
            >
              <div className="relative size-14 shrink-0 overflow-hidden rounded-lg bg-surface-2">
                {conv.imageKey ? (
                  <Image src={publicMediaUrl(conv.imageKey)} alt="" fill sizes="56px" className="object-cover" />
                ) : (
                  <Building2 className="m-auto mt-4 size-6 text-muted" aria-hidden />
                )}
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex items-baseline justify-between gap-2">
                  <p className={cn('truncate', conv.unread > 0 ? 'font-semibold' : 'font-medium')}>{conv.otherName}</p>
                  <time dateTime={conv.lastMessageAt.toISOString()} className="shrink-0 text-xs text-muted">
                    {formatDateTime(conv.lastMessageAt, locale)}
                  </time>
                </div>
                <p className="truncate text-xs text-muted">
                  {conv.side === 'buyer' ? c.withSeller : c.withBuyer} · {conv.propertyTitle ?? c.noProperty}
                </p>
                <div className="mt-0.5 flex items-center justify-between gap-2">
                  <p className="flex min-w-0 items-center gap-1 truncate text-sm text-muted">
                    {conv.lastHasAttachment && !conv.lastBody ? <Paperclip className="size-3.5 shrink-0" aria-hidden /> : null}
                    <span className="truncate">
                      {conv.lastFromMe && preview ? `${c.you}: ` : ''}
                      {preview}
                    </span>
                  </p>
                  {conv.unread > 0 ? <Badge tone="brand">{fmt(c.unread, { n: conv.unread })}</Badge> : null}
                </div>
              </div>
            </Link>
          </li>
        )
      })}
    </ul>
  )
}
