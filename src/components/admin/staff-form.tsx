'use client'

import Link from 'next/link'
import { useActionState, useState } from 'react'
import { Button } from '@/components/ui/button'
import { Field, FormError, Input, Select } from '@/components/ui/form'
import { SubmitButton } from '@/components/ui/submit-button'
import { useI18n } from '@/lib/i18n/client'
import { createStaffUser } from '@/server/admin/actions'

export function StaffForm() {
  const { t } = useI18n()
  const a = t.admin.users
  const [state, formAction] = useActionState(createStaffUser, null)
  const [copied, setCopied] = useState(false)
  const fe = state && !state.ok ? state.fieldErrors : undefined

  if (state?.ok) {
    return (
      <div className="flex flex-col gap-4" role="status" aria-live="polite">
        <p className="font-semibold">{a.createdTitle}</p>
        <p className="text-sm">{state.data.email}</p>
        <div>
          <p className="text-sm text-muted">{a.tempPassword}</p>
          <div className="mt-1 flex flex-wrap items-center gap-2">
            <code className="rounded-lg border border-border bg-surface-2 px-3 py-2 font-mono text-lg select-all">{state.data.password}</code>
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                void navigator.clipboard.writeText(state.data.password).then(() => setCopied(true))
              }}
            >
              {copied ? a.copied : a.copy}
            </Button>
          </div>
        </div>
        <p className="text-sm text-muted">{a.tempPasswordHint}</p>
        <Link href={`/admin/foydalanuvchilar/${state.data.userId}`} className="text-sm font-medium text-brand-600 hover:underline dark:text-brand-200">
          {a.openProfile}
        </Link>
      </div>
    )
  }

  return (
    <form action={formAction} className="flex flex-col gap-4" noValidate>
      <FormError message={state && !state.ok && !fe ? state.error : null} />
      <Field id="fullName" label={a.fullName} error={fe?.fullName}>
        <Input id="fullName" name="fullName" required autoComplete="off" aria-invalid={!!fe?.fullName} />
      </Field>
      <Field id="email" label={a.email} error={fe?.email}>
        <Input id="email" name="email" type="email" required autoComplete="off" aria-invalid={!!fe?.email} />
      </Field>
      <Field id="phone" label={a.phone} error={fe?.phone}>
        <Input id="phone" name="phone" type="tel" placeholder="+998 90 123 45 67" aria-invalid={!!fe?.phone} />
      </Field>
      <Field id="role" label={a.staffRole} error={fe?.role}>
        <Select id="role" name="role" defaultValue="state_operator">
          <option value="state_operator">{t.common.roles.state_operator}</option>
          <option value="super_admin">{t.common.roles.super_admin}</option>
        </Select>
      </Field>
      <SubmitButton className="self-start">{a.createSubmit}</SubmitButton>
    </form>
  )
}
