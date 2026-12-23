import { ButtonLink } from '@/components/ui/button'
import { getT } from '@/lib/i18n/server'

export const metadata = { title: '403' }

export default async function Forbidden() {
  const t = await getT()
  return (
    <div className="mx-auto flex max-w-xl flex-col items-center px-4 py-24 text-center">
      <p className="text-6xl font-bold text-brand-600">403</p>
      <h1 className="mt-4 text-2xl font-semibold">{t.common.errors.forbiddenTitle}</h1>
      <p className="mt-2 text-muted">{t.common.errors.forbiddenText}</p>
      <ButtonLink href="/" className="mt-6">{t.common.errors.home}</ButtonLink>
    </div>
  )
}
