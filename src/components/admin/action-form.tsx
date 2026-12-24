'use client'

import { useActionState, type ComponentProps, type ReactNode } from 'react'
import { FormError, FormSuccess } from '@/components/ui/form'
import { SubmitButton } from '@/components/ui/submit-button'
import type { ActionResult, ActionState } from '@/lib/action'
import { cn } from '@/lib/cn'

type Props<T> = {
  action: (prev: ActionState<T>, fd: FormData) => Promise<ActionResult<T>>
  /** hidden inputs (ids) */
  hidden?: Record<string, string>
  /** extra fields rendered above the submit button */
  children?: ReactNode
  submitLabel: ReactNode
  variant?: ComponentProps<typeof SubmitButton>['variant']
  /** native confirm() text shown before submitting */
  confirm?: string
  success?: string
  className?: string
}

/** A small form bound to one admin server action, with pending state, confirm step and result message. */
export function ActionForm<T>({ action, hidden, children, submitLabel, variant = 'primary', confirm, success, className }: Props<T>) {
  const [state, formAction] = useActionState(action, null)
  const errors = state && !state.ok ? [state.error, ...Object.values(state.fieldErrors ?? {})].join(' · ') : null
  return (
    <form
      action={formAction}
      onSubmit={(e) => {
        if (confirm && !window.confirm(confirm)) e.preventDefault()
      }}
      className={cn('flex flex-col gap-2', className)}
    >
      {Object.entries(hidden ?? {}).map(([k, v]) => (
        <input key={k} type="hidden" name={k} value={v} />
      ))}
      {children}
      <div aria-live="polite">
        <FormError message={errors} />
        {state?.ok && success ? <FormSuccess message={success} /> : null}
      </div>
      <SubmitButton size="sm" variant={variant} className="self-start">
        {submitLabel}
      </SubmitButton>
    </form>
  )
}
