import { redirect } from 'next/navigation'
import { ChangePasswordForm } from '@/components/profile/change-password-form'
import { SessionList } from '@/components/profile/session-list'
import { TwoFactorSection } from '@/components/profile/two-factor-section'
import { Card, CardBody, CardHeader } from '@/components/ui/card'
import { requirePageUser } from '@/lib/auth/rbac'
import { getSession } from '@/lib/auth/session'
import { getT } from '@/lib/i18n/server'
import { listActiveSessions } from '@/server/profile/queries'
import { describeUserAgent } from '@/server/profile/rules'

export const metadata = { title: 'Xavfsizlik' }
export const dynamic = 'force-dynamic'

export default async function ProfileSecurityPage() {
  const user = await requirePageUser()
  const session = await getSession()
  if (!session) redirect('/kirish')
  const [t, sessions] = await Promise.all([getT(), listActiveSessions(user.id, session.sessionId)])
  const s = t.profile.security
  return (
    <div className="flex flex-col gap-6">
      <Card>
        <CardHeader title={s.passwordTitle} description={s.passwordText} />
        <CardBody>
          <ChangePasswordForm />
        </CardBody>
      </Card>
      <Card>
        <CardHeader title={s.twoFaTitle} />
        <CardBody>
          <TwoFactorSection enabled={user.totpEnabled} />
        </CardBody>
      </Card>
      <Card>
        <CardHeader title={s.sessionsTitle} description={s.sessionsText} />
        <CardBody>
          <SessionList
            sessions={sessions.map((x) => ({
              handle: x.handle,
              ...describeUserAgent(x.userAgent),
              ip: x.ip,
              createdAt: x.createdAt.toISOString(),
              current: x.current,
            }))}
          />
        </CardBody>
      </Card>
    </div>
  )
}
