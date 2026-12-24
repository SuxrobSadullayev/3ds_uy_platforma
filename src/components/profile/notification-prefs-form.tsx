'use client'

import { useActionState } from 'react'
import { FormError, FormSuccess } from '@/components/ui/form'
import { SubmitButton } from '@/components/ui/submit-button'
import { useI18n } from '@/lib/i18n/client'
import { updateNotificationPrefs } from '@/server/profile/actions'

export function NotificationPrefsForm({ notifyEmail, notifySms }: { notifyEmail: boolean; notifySms: boolean }) {
  const { t } = useI18n()
  const p = t.profile.prefs
  const [state, formAction] = useActionState(updateNotificationPrefs, null)
  return (
    <form action={formAction} className="flex flex-col gap-4">
      <FormError message={state && !state.ok ? state.error : null} />
      <FormSuccess message={state?.ok ? p.saved : null} />
      <p className="text-sm text-muted">{p.text}</p>
      {(
        [
          ['notifyEmail', p.email, p.emailHint, notifyEmail],
          ['notifySms', p.sms, p.smsHint, notifySms],
        ] as const
      ).map(([name, label, hint, checked]) => (
        <label key={name} className="flex cursor-pointer items-start gap-3 rounded-lg border border-border p-4 hover:bg-surface-2">
          <input type="checkbox" name={name} defaultChecked={checked} className="mt-0.5 size-4 accent-brand-600" aria-describedby={`${name}-hint`} />
          <span>
            <span className="block text-sm font-medium">{label}</span>
            <span id={`${name}-hint`} className="block text-xs text-muted">
              {hint}
            </span>
          </span>
        </label>
      ))}
      <div>
        <SubmitButton>{t.common.actions.save}</SubmitButton>
      </div>
    </form>
  )
}
