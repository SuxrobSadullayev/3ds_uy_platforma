'use client'

import Link from 'next/link'
import { useActionState, useState } from 'react'
import { Checkbox, Field, FormError, Input, Select } from '@/components/ui/form'
import { SubmitButton } from '@/components/ui/submit-button'
import { SELF_SERVICE_ROLES } from '@/lib/auth/roles'
import { useI18n } from '@/lib/i18n/client'
import { register } from '@/server/auth/actions'

export function RegisterForm({ referralCode }: { referralCode?: string }) {
  const { t } = useI18n()
  const [state, formAction] = useActionState(register, null)
  const [role, setRole] = useState<string>('buyer')
  const fe = state && !state.ok ? state.fieldErrors : undefined
  const isOrg = role === 'company' || role === 'bank'
  return (
    <form action={formAction} className="flex flex-col gap-4" noValidate>
      <FormError message={state && !state.ok ? state.error : null} />
      <Field id="role" label={t.auth.role} error={fe?.role} hint={isOrg ? t.auth.orgHint : undefined}>
        <Select id="role" name="role" value={role} onChange={(e) => setRole(e.target.value)}>
          {SELF_SERVICE_ROLES.map((r) => (
            <option key={r} value={r}>
              {t.common.roles[r]}
            </option>
          ))}
        </Select>
      </Field>
      <Field id="fullName" label={t.auth.fullName} error={fe?.fullName}>
        <Input id="fullName" name="fullName" autoComplete="name" required aria-invalid={!!fe?.fullName} />
      </Field>
      {isOrg ? (
        <div className="grid gap-4 sm:grid-cols-2">
          <Field id="organizationName" label={t.auth.organizationName} error={fe?.organizationName}>
            <Input id="organizationName" name="organizationName" autoComplete="organization" aria-invalid={!!fe?.organizationName} />
          </Field>
          <Field id="organizationTin" label={t.auth.organizationTin} error={fe?.organizationTin}>
            <Input id="organizationTin" name="organizationTin" inputMode="numeric" maxLength={9} aria-invalid={!!fe?.organizationTin} />
          </Field>
        </div>
      ) : null}
      <div className="grid gap-4 sm:grid-cols-2">
        <Field id="email" label={t.auth.email} error={fe?.email}>
          <Input id="email" name="email" type="email" autoComplete="email" required aria-invalid={!!fe?.email} />
        </Field>
        <Field id="phone" label={t.auth.phone} error={fe?.phone}>
          <Input id="phone" name="phone" type="tel" autoComplete="tel" placeholder="+998 90 123 45 67" required aria-invalid={!!fe?.phone} />
        </Field>
      </div>
      <Field id="password" label={t.auth.password} error={fe?.password} hint={t.auth.passwordHint}>
        <Input id="password" name="password" type="password" autoComplete="new-password" required aria-invalid={!!fe?.password} />
      </Field>
      <Field id="referralCode" label={t.auth.referralCode} error={fe?.referralCode}>
        <Input id="referralCode" name="referralCode" defaultValue={referralCode} autoComplete="off" />
      </Field>
      <Checkbox
        name="acceptTerms"
        required
        label={
          <span>
            <Link href="/shartlar" className="text-brand-600 underline dark:text-brand-200" target="_blank">
              {t.common.footer.terms}
            </Link>{' '}
            {t.auth.acceptTermsSuffix}
          </span>
        }
      />
      {fe?.acceptTerms ? <p className="text-sm text-danger">{fe.acceptTerms}</p> : null}
      <SubmitButton size="lg">{t.auth.registerSubmit}</SubmitButton>
      <p className="text-center text-sm text-muted">
        {t.auth.haveAccount}{' '}
        <Link href="/kirish" className="font-medium text-brand-600 hover:underline dark:text-brand-200">
          {t.common.nav.login}
        </Link>
      </p>
    </form>
  )
}
