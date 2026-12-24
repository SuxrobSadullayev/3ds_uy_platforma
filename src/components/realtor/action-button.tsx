'use client'

import { Loader2 } from 'lucide-react'
import { useRouter } from 'next/navigation'
import { useState, useTransition, type ComponentProps, type ReactNode } from 'react'
import { Button } from '@/components/ui/button'

type Result = { ok: true } | { ok: false; error: string }

/**
 * Button that runs a server action with a fixed input, optionally after a confirm prompt.
 * Shows the action's error next to the button; navigates to `redirectTo` on success.
 */
export function ActionButton<I>({
  action,
  input,
  children,
  confirm,
  redirectTo,
  successText,
  ...buttonProps
}: {
  action: (input: I) => Promise<Result>
  input: I
  children: ReactNode
  confirm?: string
  redirectTo?: string
  successText?: string
} & Omit<ComponentProps<typeof Button>, 'onClick' | 'children'>) {
  const router = useRouter()
  const [pending, start] = useTransition()
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null)
  return (
    <span className="inline-flex flex-col items-start gap-1">
      <Button
        {...buttonProps}
        disabled={pending || buttonProps.disabled}
        aria-busy={pending}
        onClick={() => {
          if (confirm && !window.confirm(confirm)) return
          setMessage(null)
          start(async () => {
            const res = await action(input)
            if (!res.ok) return setMessage({ ok: false, text: res.error })
            if (successText) setMessage({ ok: true, text: successText })
            if (redirectTo) router.push(redirectTo)
            else router.refresh()
          })
        }}
      >
        {pending ? <Loader2 className="animate-spin" aria-hidden /> : null}
        {children}
      </Button>
      <span aria-live="polite" className={message?.ok ? 'text-xs text-success' : 'text-xs text-danger'}>
        {message?.text}
      </span>
    </span>
  )
}
