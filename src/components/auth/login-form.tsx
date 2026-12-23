'use client'

import Link from 'next/link'
import { useActionState } from 'react'
import { Field, FormError, Input } from '@/components/ui/form'
import { SubmitButton } from '@/components/ui/submit-button'
import { useI18n } from '@/lib/i18n/client'
import { login } from '@/server/auth/actions'

export function LoginForm({ next }: { next?: string }) {
  const { t } = useI18n()
  const [state, formAction] = useActionState(login, null)
  const fe = state && !state.ok ? state.fieldErrors : undefined
  return (
    <form action={formAction} className="flex flex-col gap-4" noValidate>
      <FormError message={state && !state.ok && !fe ? state.error : null} />
      {next ? <input type="hidden" name="next" value={next} /> : null}
      <Field id="email" label={t.auth.email} error={fe?.email}>
        <Input id="email" name="email" type="email" autoComplete="email" required aria-invalid={!!fe?.email} />
      </Field>
      <Field id="password" label={t.auth.password} error={fe?.password}>
        <Input id="password" name="password" type="password" autoComplete="current-password" required aria-invalid={!!fe?.password} />
      </Field>
      <SubmitButton size="lg">{t.auth.loginSubmit}</SubmitButton>
      <p className="text-center text-sm text-muted">
        {t.auth.noAccount}{' '}
        <Link href="/royxatdan-otish" className="font-medium text-brand-600 hover:underline dark:text-brand-200">
          {t.common.nav.register}
        </Link>
      </p>
    </form>
  )
}
