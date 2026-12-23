import { redirect } from 'next/navigation'
import { TwoFactorForm } from '@/components/auth/two-factor-form'
import { Card, CardBody } from '@/components/ui/card'
import { safeNext } from '@/lib/auth/roles'
import { getSession } from '@/lib/auth/session'
import { getT } from '@/lib/i18n/server'

export const metadata = { title: 'Ikki bosqichli tasdiqlash' }

export default async function TwoFactorPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const [session, t, { next }] = await Promise.all([getSession(), getT(), searchParams])
  if (!session) redirect('/kirish')
  if (session.twoFactorVerified) redirect('/')
  return (
    <>
      <h1 className="text-center text-2xl font-bold">{t.auth.totpTitle}</h1>
      <p className="mt-1 text-center text-muted">{t.auth.totpSubtitle}</p>
      <Card className="mt-6">
        <CardBody>
          <TwoFactorForm next={safeNext(next) ?? undefined} />
        </CardBody>
      </Card>
    </>
  )
}
