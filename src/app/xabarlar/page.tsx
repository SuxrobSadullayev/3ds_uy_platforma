import { ConversationList } from '@/components/chat/conversation-list'
import { ButtonLink } from '@/components/ui/button'
import { Card, EmptyState, PageHeader } from '@/components/ui/card'
import { requirePageUser } from '@/lib/auth/rbac'
import { getLocale, getT } from '@/lib/i18n/server'
import { listConversations } from '@/server/chat/queries'

export const dynamic = 'force-dynamic'

export default async function MessagesPage() {
  const user = await requirePageUser()
  const [t, locale, items] = await Promise.all([getT(), getLocale(), listConversations(user.id)])
  const c = t.buyer.chat
  return (
    <>
      <PageHeader title={c.title} description={c.subtitle} />
      {items.length === 0 ? (
        <EmptyState title={c.empty} text={c.emptyText} action={<ButtonLink href="/mulklar">{t.buyer.dashboard.browseCatalog}</ButtonLink>} />
      ) : (
        <Card className="overflow-hidden">
          <ConversationList items={items} t={t} locale={locale} />
        </Card>
      )}
    </>
  )
}
