'use client'

import { useActionState, useEffect, useRef } from 'react'
import { Field, FormError, FormSuccess, Input, Select, Textarea } from '@/components/ui/form'
import { SubmitButton } from '@/components/ui/submit-button'
import { useI18n } from '@/lib/i18n/client'
import { addInteraction } from '@/server/realtor/actions'

export function InteractionForm({ clientId, defaultAt }: { clientId: string; defaultAt: string }) {
  const { t } = useI18n()
  const r = t.realtor.interactions
  const formRef = useRef<HTMLFormElement>(null)
  const [state, formAction] = useActionState(addInteraction, null)
  const fe = state && !state.ok ? state.fieldErrors : undefined
  useEffect(() => {
    if (state?.ok) formRef.current?.reset()
  }, [state])
  return (
    <form ref={formRef} action={formAction} className="grid gap-4 sm:grid-cols-2" noValidate>
      <div className="sm:col-span-2" aria-live="polite">
        <FormError message={state && !state.ok ? state.error : null} />
        <FormSuccess message={state?.ok ? r.saved : null} />
      </div>
      <input type="hidden" name="clientId" value={clientId} />
      <Field id="ia-kind" label={r.kind} error={fe?.kind}>
        <Select id="ia-kind" name="kind" defaultValue="call">
          {(['call', 'meeting', 'message', 'showing'] as const).map((k) => (
            <option key={k} value={k}>
              {t.realtor.kinds[k]}
            </option>
          ))}
        </Select>
      </Field>
      <Field id="ia-at" label={r.at} error={fe?.scheduledAt} hint={r.addHint}>
        <Input id="ia-at" name="scheduledAt" type="datetime-local" defaultValue={defaultAt} required aria-invalid={!!fe?.scheduledAt} />
      </Field>
      <Field id="ia-note" label={r.note} error={fe?.note} className="sm:col-span-2">
        <Textarea id="ia-note" name="note" required maxLength={2000} aria-invalid={!!fe?.note} />
      </Field>
      <div className="sm:col-span-2">
        <SubmitButton>{r.add}</SubmitButton>
      </div>
    </form>
  )
}
