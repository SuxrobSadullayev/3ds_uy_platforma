'use client'

import { useActionState, useEffect, useRef } from 'react'
import { Field, FormError, FormSuccess, Input } from '@/components/ui/form'
import { SubmitButton } from '@/components/ui/submit-button'
import { fmt } from '@/lib/format'
import { useI18n } from '@/lib/i18n/client'
import { assignRealtor, unassignRealtor } from '@/server/realtor/actions'
import { ActionButton } from './action-button'

export type AssignedRealtor = { realtorId: string; fullName: string; email: string; commissionPercent: number }

/**
 * Owner-side form to assign a realtor (by email) to a property. Other cabinets render it on their
 * property pages; pass the current assignments from `propertyRealtors()` (src/server/realtor/queries.ts).
 */
export function AssignRealtorForm({ propertyId, assigned = [] }: { propertyId: string; assigned?: AssignedRealtor[] }) {
  const { t } = useI18n()
  const a = t.realtor.assign
  const formRef = useRef<HTMLFormElement>(null)
  const [state, formAction] = useActionState(assignRealtor, null)
  const fe = state && !state.ok ? state.fieldErrors : undefined
  useEffect(() => {
    if (state?.ok) formRef.current?.reset()
  }, [state])
  const idp = `assign-${propertyId.slice(0, 8)}`
  return (
    <div className="flex flex-col gap-4">
      {assigned.length > 0 ? (
        <div>
          <h3 className="text-sm font-medium">{a.current}</h3>
          <ul className="mt-2 divide-y divide-border rounded-lg border border-border">
            {assigned.map((r) => (
              <li key={r.realtorId} className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 text-sm">
                <span>
                  {r.fullName} <span className="text-muted">({r.email}) · {r.commissionPercent}%</span>
                </span>
                <ActionButton action={unassignRealtor} input={{ propertyId, realtorId: r.realtorId }} confirm={a.removeConfirm} variant="ghost" size="sm">
                  {a.remove}
                </ActionButton>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
      <form ref={formRef} action={formAction} className="grid gap-3 sm:grid-cols-[1fr_10rem_auto] sm:items-start" noValidate>
        <div className="sm:col-span-3" aria-live="polite">
          <FormError message={state && !state.ok ? state.error : null} />
          <FormSuccess message={state?.ok ? fmt(a.success, { name: state.data.realtorName }) : null} />
        </div>
        <input type="hidden" name="propertyId" value={propertyId} />
        <Field id={`${idp}-email`} label={a.email} error={fe?.realtorEmail}>
          <Input id={`${idp}-email`} name="realtorEmail" type="email" required aria-invalid={!!fe?.realtorEmail} />
        </Field>
        <Field id={`${idp}-pct`} label={a.percent} error={fe?.commissionPercent} hint={a.percentHint}>
          <Input id={`${idp}-pct`} name="commissionPercent" inputMode="decimal" defaultValue="1" required aria-invalid={!!fe?.commissionPercent} />
        </Field>
        <SubmitButton className="sm:mt-6">{a.submit}</SubmitButton>
      </form>
    </div>
  )
}
