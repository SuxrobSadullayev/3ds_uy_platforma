import { redirect } from 'next/navigation'
import { LoginForm } from '@/components/auth/login-form'
import { Card, CardBody } from '@/components/ui/card'
import { ROLE_HOME, safeNext } from '@/lib/auth/roles'
import { getCurrentUser } from '@/lib/auth/session'
import { getT } from '@/lib/i18n/server'

export const metadata = { title: 'Kirish' }

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const [user, t, { next }] = await Promise.all([getCurrentUser(), getT(), searchParams])
  if (user) redirect(safeNext(next) ?? ROLE_HOME[user.role])
  return (
    <>
      <h1 className="text-center text-2xl font-bold">{t.auth.loginTitle}</h1>
      <p className="mt-1 text-center text-muted">{t.auth.loginSubtitle}</p>
      <Card className="mt-6">
        <CardBody>
          <LoginForm next={safeNext(next) ?? undefined} />
        </CardBody>
      </Card>
    </>
  )
}
