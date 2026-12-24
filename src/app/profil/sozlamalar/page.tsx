import { NotificationPrefsForm } from '@/components/profile/notification-prefs-form'
import { Card, CardBody, CardHeader } from '@/components/ui/card'
import { requirePageUser } from '@/lib/auth/rbac'
import { getT } from '@/lib/i18n/server'

export const metadata = { title: 'Bildirishnoma sozlamalari' }

export default async function ProfilePrefsPage() {
  const user = await requirePageUser()
  const t = await getT()
  return (
    <Card>
      <CardHeader title={t.profile.prefs.title} />
      <CardBody>
        <NotificationPrefsForm notifyEmail={user.notifyEmail} notifySms={user.notifySms} />
      </CardBody>
    </Card>
  )
}
