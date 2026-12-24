import { PersonalForm } from '@/components/profile/personal-form'
import { Card, CardBody, CardHeader } from '@/components/ui/card'
import { requirePageUser } from '@/lib/auth/rbac'
import { getT } from '@/lib/i18n/server'

export default async function ProfilePersonalPage() {
  const user = await requirePageUser()
  const t = await getT()
  return (
    <Card>
      <CardHeader title={t.profile.personal.title} />
      <CardBody>
        <PersonalForm fullName={user.fullName} email={user.email} phone={user.phone ?? ''} locale={user.locale} role={t.common.roles[user.role]} />
      </CardBody>
    </Card>
  )
}
