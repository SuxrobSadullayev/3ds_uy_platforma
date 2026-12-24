'use client'

import { useActionState, useEffect, useRef } from 'react'
import { Field, FormError, FormSuccess, Input } from '@/components/ui/form'
import { SubmitButton } from '@/components/ui/submit-button'
import { useI18n } from '@/lib/i18n/client'
import { changePassword } from '@/server/profile/actions'

export function ChangePasswordForm() {
  const { t } = useI18n()
  const s = t.profile.security
  const [state, formAction] = useActionState(changePassword, null)
  const ref = useRef<HTMLFormElement>(null)
  const fe = state && !state.ok ? state.fieldErrors : undefined
  useEffect(() => {
    if (state?.ok) ref.current?.reset()
  }, [state])
  return (
    <form ref={ref} action={formAction} className="flex max-w-md flex-col gap-4" noValidate>
      <FormError message={state && !state.ok ? state.error : null} />
      <FormSuccess message={state?.ok ? s.passwordChanged : null} />
      <Field id="currentPassword" label={s.currentPassword} error={fe?.currentPassword}>
        <Input id="currentPassword" name="currentPassword" type="password" autoComplete="current-password" required aria-invalid={!!fe?.currentPassword} />
      </Field>
      <Field id="newPassword" label={s.newPassword} error={fe?.newPassword} hint={s.newPasswordHint}>
        <Input id="newPassword" name="newPassword" type="password" autoComplete="new-password" required aria-invalid={!!fe?.newPassword} />
      </Field>
      <Field id="confirmPassword" label={s.confirmPassword} error={fe?.confirmPassword}>
        <Input id="confirmPassword" name="confirmPassword" type="password" autoComplete="new-password" required aria-invalid={!!fe?.confirmPassword} />
      </Field>
      <div>
        <SubmitButton>{s.changePassword}</SubmitButton>
      </div>
    </form>
  )
}
