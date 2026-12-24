'use client'

import { useState, useTransition } from 'react'
import { Button } from '@/components/ui/button'
import type { ActionResult } from '@/lib/action'
import { deleteHolding, removeWatchItem } from '@/server/investor/actions'

function ConfirmButton({ label, confirmText, run }: { label: string; confirmText?: string; run: () => Promise<ActionResult<unknown>> }) {
  const [pending, start] = useTransition()
  const [error, setError] = useState<string | null>(null)
  return (
    <span className="inline-flex flex-col items-start">
      <Button
        variant="ghost"
        size="sm"
        className="text-danger"
        disabled={pending}
        aria-busy={pending}
        onClick={() => {
          if (confirmText && !window.confirm(confirmText)) return
          start(async () => {
            const r = await run()
            setError(r.ok ? null : r.error)
          })
        }}
      >
        {label}
      </Button>
      {error ? (
        <span role="alert" className="text-xs text-danger">
          {error}
        </span>
      ) : null}
    </span>
  )
}

export function DeleteHoldingButton({ id, label, confirmText }: { id: string; label: string; confirmText: string }) {
  return <ConfirmButton label={label} confirmText={confirmText} run={() => deleteHolding({ id })} />
}

export function RemoveWatchButton({ id, label }: { id: string; label: string }) {
  return <ConfirmButton label={label} run={() => removeWatchItem({ id })} />
}
