'use client'

import { useActionState } from 'react'
import { Field, FormError, Input } from '@/components/ui/form'
import { SubmitButton } from '@/components/ui/submit-button'
import { useI18n } from '@/lib/i18n/client'
import { verifyTwoFactor } from '@/server/auth/actions'

export function TwoFactorForm({ next }: { next?: string }) {
  const { t } = useI18n()
  const [state, formAction] = useActionState(verifyTwoFactor, null)
  const fe = state && !state.ok ? state.fieldErrors : undefined
  return (
    <form action={formAction} className="flex flex-col gap-4">
      <FormError message={state && !state.ok && !fe ? state.error : null} />
      {next ? <input type="hidden" name="next" value={next} /> : null}
      <Field id="code" label={t.auth.totpCode} error={fe?.code}>
        <Input id="code" name="code" inputMode="numeric" autoComplete="one-time-code" maxLength={6} pattern="\d{6}" required autoFocus className="text-center text-lg tracking-[0.5em]" />
      </Field>
      <SubmitButton size="lg">{t.common.actions.confirm}</SubmitButton>
    </form>
  )
}
