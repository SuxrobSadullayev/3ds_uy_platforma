'use client'

import { useActionState } from 'react'
import { Field, FormError, FormSuccess, Input, Select } from '@/components/ui/form'
import { SubmitButton } from '@/components/ui/submit-button'
import { LOCALE_LABELS, LOCALES } from '@/lib/i18n/config'
import { useI18n } from '@/lib/i18n/client'
import { updatePersonal } from '@/server/profile/actions'

export function PersonalForm({ fullName, email, phone, locale, role }: { fullName: string; email: string; phone: string; locale: string; role: string }) {
  const { t } = useI18n()
  const p = t.profile.personal
  const [state, formAction] = useActionState(updatePersonal, null)
  const fe = state && !state.ok ? state.fieldErrors : undefined
  return (
    <form action={formAction} className="flex flex-col gap-4" noValidate>
      <FormError message={state && !state.ok ? state.error : null} />
      <FormSuccess message={state?.ok ? p.saved : null} />
      <Field id="fullName" label={p.fullName} error={fe?.fullName}>
        <Input id="fullName" name="fullName" defaultValue={fullName} autoComplete="name" required maxLength={120} aria-invalid={!!fe?.fullName} />
      </Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field id="email" label={p.email} hint={p.emailHint}>
          <Input id="email" value={email} readOnly disabled aria-describedby="email-hint" />
        </Field>
        <Field id="phone" label={p.phone} error={fe?.phone}>
          <Input id="phone" name="phone" type="tel" defaultValue={phone} autoComplete="tel" placeholder="+998 90 123 45 67" required aria-invalid={!!fe?.phone} />
        </Field>
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field id="locale" label={p.locale} error={fe?.locale}>
          <Select id="locale" name="locale" defaultValue={locale}>
            {LOCALES.map((l) => (
              <option key={l} value={l}>
                {LOCALE_LABELS[l]}
              </option>
            ))}
          </Select>
        </Field>
        <Field id="role" label={p.role}>
          <Input id="role" value={role} readOnly disabled />
        </Field>
      </div>
      <div>
        <SubmitButton>{t.common.actions.save}</SubmitButton>
      </div>
    </form>
  )
}
