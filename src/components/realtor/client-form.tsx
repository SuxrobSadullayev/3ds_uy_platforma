'use client'

import { useRouter } from 'next/navigation'
import { useActionState, useEffect, useRef } from 'react'
import { Field, FormError, FormSuccess, Input, Select, Textarea } from '@/components/ui/form'
import { SubmitButton } from '@/components/ui/submit-button'
import { useI18n } from '@/lib/i18n/client'
import { saveClient } from '@/server/realtor/actions'

export type ClientFormValues = {
  id: string
  fullName: string
  phone: string | null
  email: string | null
  interests: string | null
  budget: number | null
  status: 'lead' | 'active' | 'won' | 'lost'
}

export function ClientForm({ client }: { client?: ClientFormValues }) {
  const { t } = useI18n()
  const r = t.realtor
  const router = useRouter()
  const formRef = useRef<HTMLFormElement>(null)
  const [state, formAction] = useActionState(saveClient, null)
  const fe = state && !state.ok ? state.fieldErrors : undefined

  useEffect(() => {
    if (state?.ok && !client) {
      formRef.current?.reset()
      router.push(`/rieltor/mijozlar/${state.data.id}`)
    }
  }, [state, client, router])

  const p = client ? `c-${client.id.slice(0, 8)}-` : 'c-new-'
  return (
    <form ref={formRef} action={formAction} className="grid gap-4 sm:grid-cols-2" noValidate>
      <div className="sm:col-span-2" aria-live="polite">
        <FormError message={state && !state.ok ? state.error : null} />
        <FormSuccess message={state?.ok && client ? r.clients.saved : null} />
      </div>
      {client ? <input type="hidden" name="id" value={client.id} /> : null}
      <Field id={`${p}name`} label={r.clients.name} error={fe?.fullName}>
        <Input id={`${p}name`} name="fullName" defaultValue={client?.fullName} required maxLength={120} autoComplete="off" aria-invalid={!!fe?.fullName} />
      </Field>
      <Field id={`${p}status`} label={r.clients.status} error={fe?.status}>
        <Select id={`${p}status`} name="status" defaultValue={client?.status ?? 'lead'}>
          {(['lead', 'active', 'won', 'lost'] as const).map((s) => (
            <option key={s} value={s}>
              {r.status[s]}
            </option>
          ))}
        </Select>
      </Field>
      <Field id={`${p}phone`} label={r.clients.phone} error={fe?.phone}>
        <Input id={`${p}phone`} name="phone" type="tel" defaultValue={client?.phone ?? ''} placeholder="+998 90 123 45 67" aria-invalid={!!fe?.phone} />
      </Field>
      <Field id={`${p}email`} label={r.clients.email} error={fe?.email}>
        <Input id={`${p}email`} name="email" type="email" defaultValue={client?.email ?? ''} aria-invalid={!!fe?.email} />
      </Field>
      <Field id={`${p}budget`} label={r.clients.budget} error={fe?.budget}>
        <Input id={`${p}budget`} name="budget" inputMode="numeric" defaultValue={client?.budget ?? ''} aria-invalid={!!fe?.budget} />
      </Field>
      <Field id={`${p}interests`} label={r.clients.interests} error={fe?.interests} hint={r.clients.interestsHint} className="sm:col-span-2">
        <Textarea id={`${p}interests`} name="interests" defaultValue={client?.interests ?? ''} maxLength={1000} />
      </Field>
      <div className="sm:col-span-2">
        <SubmitButton>{client ? t.common.actions.save : t.common.actions.create}</SubmitButton>
      </div>
    </form>
  )
}
