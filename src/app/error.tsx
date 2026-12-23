'use client'

import { useEffect } from 'react'
import { Button } from '@/components/ui/button'
import { useI18n } from '@/lib/i18n/client'

export default function Error({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  const { t } = useI18n()
  useEffect(() => console.error(error), [error])
  return (
    <div className="mx-auto flex max-w-xl flex-col items-center px-4 py-24 text-center">
      <h1 className="text-2xl font-semibold">{t.common.errors.serverTitle}</h1>
      <p className="mt-2 text-muted">{t.common.errors.serverText}</p>
      {error.digest ? <p className="mt-2 font-mono text-xs text-muted">ID: {error.digest}</p> : null}
      <Button onClick={reset} className="mt-6">{t.common.errors.retry}</Button>
    </div>
  )
}
