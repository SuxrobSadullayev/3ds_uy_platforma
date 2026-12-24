import { ArrowLeft, Building2 } from 'lucide-react'
import Image from 'next/image'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { ChatThread } from '@/components/chat/chat-thread'
import { ConversationList } from '@/components/chat/conversation-list'
import { Card } from '@/components/ui/card'
import { requirePageUser } from '@/lib/auth/rbac'
import { getLocale, getT } from '@/lib/i18n/server'
import { publicMediaUrl } from '@/lib/services/storage'
import { uuid } from '@/lib/validation/common'
import { getThread, listConversations } from '@/server/chat/queries'

export const dynamic = 'force-dynamic'

export default async function ConversationPage({ params }: { params: Promise<{ id: string }> }) {
  const user = await requirePageUser()
  const { id } = await params
  if (!uuid.safeParse(id).success) notFound()
  const [t, locale, thread, conversations] = await Promise.all([getT(), getLocale(), getThread(user.id, id), listConversations(user.id)])
  if (!thread) notFound()
  const c = t.buyer.chat

  return (
    <div className="grid gap-6 lg:grid-cols-[22rem_1fr]">
      <Card className="hidden max-h-[calc(100dvh-10rem)] overflow-y-auto lg:block">
        <ConversationList items={conversations} activeId={thread.id} t={t} locale={locale} />
      </Card>
      <Card className="flex h-[calc(100dvh-10rem)] min-h-[480px] flex-col overflow-hidden">
        <header className="flex items-center gap-3 border-b border-border px-4 py-3">
          <Link href="/xabarlar" className="rounded-lg p-1.5 text-muted hover:bg-surface-2 hover:text-fg lg:hidden" aria-label={c.back}>
            <ArrowLeft className="size-5" aria-hidden />
          </Link>
          <div className="relative size-10 shrink-0 overflow-hidden rounded-lg bg-surface-2">
            {thread.imageKey ? (
              <Image src={publicMediaUrl(thread.imageKey)} alt="" fill sizes="40px" className="object-cover" />
            ) : (
              <Building2 className="m-auto mt-2.5 size-5 text-muted" aria-hidden />
            )}
          </div>
          <div className="min-w-0">
            <h1 className="truncate font-semibold">{thread.otherName}</h1>
            <p className="truncate text-xs text-muted">
              {thread.side === 'buyer' ? c.withSeller : c.withBuyer} ·{' '}
              {thread.propertyId && thread.propertyTitle ? (
                <Link href={`/mulklar/${thread.propertyId}`} className="hover:underline">
                  {thread.propertyTitle}
                </Link>
              ) : (
                c.noProperty
              )}
            </p>
          </div>
        </header>
        {thread.truncated ? <p className="border-b border-border px-4 py-1.5 text-center text-xs text-muted">{c.olderTruncated}</p> : null}
        <ChatThread conversationId={thread.id} meId={user.id} initial={thread.messages} />
      </Card>
    </div>
  )
}
