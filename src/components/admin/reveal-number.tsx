'use client'

import { useState, useTransition } from 'react'
import { Button } from '@/components/ui/button'
import { maskTail } from '@/lib/admin/shape'
import { useI18n } from '@/lib/i18n/client'
import { revealKycNumber } from '@/server/admin/actions'

/** Shows the masked document number; revealing calls the server (audit-logged) and never caches across renders. */
export function RevealNumber({ submissionId, last4 }: { submissionId: string; last4: string }) {
  const { t } = useI18n()
  const [number, setNumber] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [pending, start] = useTransition()
  return (
    <div className="flex flex-wrap items-center gap-2">
      <code className="font-mono" aria-live="polite">{number ?? maskTail(last4)}</code>
      {number ? (
        <Button variant="ghost" size="sm" onClick={() => setNumber(null)}>
          {t.admin.kyc.hide}
        </Button>
      ) : (
        <Button
          variant="outline"
          size="sm"
          disabled={pending}
          title={t.admin.kyc.revealHint}
          onClick={() =>
            start(async () => {
              const r = await revealKycNumber({ submissionId })
              if (r.ok) {
                setNumber(r.data.number)
                setError(null)
              } else setError(r.error)
            })
          }
        >
          {t.admin.kyc.show}
        </Button>
      )}
      {error ? <span role="alert" className="text-sm text-danger">{error}</span> : null}
    </div>
  )
}
