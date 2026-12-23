import { redirect } from 'next/navigation'
import { RegisterForm } from '@/components/auth/register-form'
import { Card, CardBody } from '@/components/ui/card'
import { ROLE_HOME } from '@/lib/auth/roles'
import { getCurrentUser } from '@/lib/auth/session'
import { getT } from '@/lib/i18n/server'

export const metadata = { title: "Ro'yxatdan o'tish" }

export default async function RegisterPage({ searchParams }: { searchParams: Promise<{ ref?: string }> }) {
  const [user, t, { ref }] = await Promise.all([getCurrentUser(), getT(), searchParams])
  if (user) redirect(ROLE_HOME[user.role])
  return (
    <>
      <h1 className="text-center text-2xl font-bold">{t.auth.registerTitle}</h1>
      <p className="mt-1 text-center text-muted">{t.auth.registerSubtitle}</p>
      <Card className="mt-6">
        <CardBody>
          <RegisterForm referralCode={ref?.slice(0, 12)} />
        </CardBody>
      </Card>
    </>
  )
}
