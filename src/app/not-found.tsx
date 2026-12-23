import { ButtonLink } from '@/components/ui/button'
import { getT } from '@/lib/i18n/server'

export default async function NotFound() {
  const t = await getT()
  return (
    <div className="mx-auto flex max-w-xl flex-col items-center px-4 py-24 text-center">
      <p className="text-6xl font-bold text-brand-600">404</p>
      <h1 className="mt-4 text-2xl font-semibold">{t.common.errors.notFoundTitle}</h1>
      <p className="mt-2 text-muted">{t.common.errors.notFoundText}</p>
      <ButtonLink href="/" className="mt-6">{t.common.errors.home}</ButtonLink>
    </div>
  )
}
