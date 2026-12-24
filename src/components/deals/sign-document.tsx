'use client'

import { PenLine } from 'lucide-react'
import { useRouter } from 'next/navigation'
import { useActionState, useId, useState } from 'react'
import { Button } from '@/components/ui/button'
import { Dialog } from '@/components/ui/dialog'
import { Field, FormError, Input } from '@/components/ui/form'
import { SubmitButton } from '@/components/ui/submit-button'
import { useI18n } from '@/lib/i18n/client'
import { signWithPassword } from '@/server/documents/actions'
import { EimzoSigner } from './eimzo-signer'

/** "Imzolash" button + dialog: platform signature (password) or E-IMZO (only when its verification server is configured). */
export function SignDocument({
  documentId,
  sha256,
  eimzoEnabled,
  eimzoApiKey,
}: {
  documentId: string
  sha256: string
  eimzoEnabled: boolean
  eimzoApiKey: string | null
}) {
  const { t } = useI18n()
  const d = t.deals.documents
  const router = useRouter()
  const ids = useId()
  const [open, setOpen] = useState(false)
  const [method, setMethod] = useState<'platform' | 'eimzo'>('platform')
  const [state, formAction] = useActionState(async (prev: Awaited<ReturnType<typeof signWithPassword>> | null, fd: FormData) => {
    const res = await signWithPassword(prev, fd)
    if (res.ok) done()
    return res
  }, null)
  const fe = state && !state.ok ? state.fieldErrors : undefined

  function done() {
    setOpen(false)
    router.refresh()
  }

  return (
    <>
      <Button size="sm" onClick={() => setOpen(true)}>
        <PenLine aria-hidden />
        {d.sign}
      </Button>
      <Dialog open={open} onClose={() => setOpen(false)} title={d.signTitle}>
        <div className="flex flex-col gap-4">
          <p className="text-sm">{d.signIntro}</p>
          <p className="break-all rounded-lg bg-surface-2 px-3 py-2 font-mono text-xs">
            <span className="sr-only">{d.hash}: </span>
            {sha256}
          </p>
          <fieldset className="flex flex-col gap-2">
            <legend className="mb-1 text-sm font-medium">{d.methodLabel}</legend>
            <label className="flex items-center gap-2 text-sm">
              <input type="radio" name={`${ids}-method`} checked={method === 'platform'} onChange={() => setMethod('platform')} className="accent-brand-600" />
              {d.methodPlatform}
            </label>
            <label className={`flex items-center gap-2 text-sm ${eimzoEnabled ? '' : 'opacity-60'}`}>
              <input
                type="radio"
                name={`${ids}-method`}
                checked={method === 'eimzo'}
                onChange={() => setMethod('eimzo')}
                disabled={!eimzoEnabled}
                aria-describedby={eimzoEnabled ? undefined : `${ids}-eimzo-off`}
                className="accent-brand-600"
              />
              {d.methodEimzo}
            </label>
            {eimzoEnabled ? null : (
              <p id={`${ids}-eimzo-off`} className="text-xs text-muted">
                {d.eimzoDisabled}
              </p>
            )}
          </fieldset>
          {method === 'platform' ? (
            <form action={formAction} className="flex flex-col gap-3" noValidate>
              <input type="hidden" name="documentId" value={documentId} />
              <Field id={`${ids}-password`} label={d.passwordLabel} hint={d.passwordHint} error={fe?.password}>
                <Input id={`${ids}-password`} name="password" type="password" autoComplete="current-password" required aria-invalid={!!fe?.password} />
              </Field>
              <div aria-live="polite">
                <FormError message={state && !state.ok && !fe?.password ? state.error : null} />
              </div>
              <SubmitButton>{d.signSubmit}</SubmitButton>
            </form>
          ) : (
            <EimzoSigner documentId={documentId} sha256={sha256} apiKey={eimzoApiKey} onSigned={done} />
          )}
        </div>
      </Dialog>
    </>
  )
}
