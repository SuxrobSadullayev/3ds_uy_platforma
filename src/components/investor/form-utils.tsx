'use client'

import { Loader2 } from 'lucide-react'
import { startTransition, type ComponentProps, type FormEvent } from 'react'
import { Button } from '@/components/ui/button'

/**
 * onSubmit handler that runs a useActionState action without React's automatic form reset,
 * so users keep their input when the server returns validation errors.
 */
export function submitKeepingValues(run: (fd: FormData) => void) {
  return (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    const fd = new FormData(e.currentTarget)
    startTransition(() => run(fd))
  }
}

export function PendingButton({ pending, children, ...props }: ComponentProps<typeof Button> & { pending: boolean }) {
  return (
    <Button type="submit" disabled={pending} aria-busy={pending} {...props}>
      {pending ? <Loader2 className="animate-spin" aria-hidden /> : null}
      {children}
    </Button>
  )
}
