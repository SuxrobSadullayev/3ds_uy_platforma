'use client'

import { ShieldCheck, ShieldOff } from 'lucide-react'
import { useRouter } from 'next/navigation'
import { useActionState, useEffect, useState, useTransition } from 'react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Field, FormError, FormSuccess, Input } from '@/components/ui/form'
import { SubmitButton } from '@/components/ui/submit-button'
import { useI18n } from '@/lib/i18n/client'
import { confirmTotp, disableTotp, startTotpSetup } from '@/server/profile/actions'
import { CopyButton } from './copy-button'

export function TwoFactorSection({ enabled }: { enabled: boolean }) {
  const { t } = useI18n()
  const s = t.profile.security
  return (
    <div className="flex flex-col gap-4">
      <p className="flex items-center gap-2 text-sm">
        {enabled ? <ShieldCheck className="size-5 text-success" aria-hidden /> : <ShieldOff className="size-5 text-muted" aria-hidden />}
        <Badge tone={enabled ? 'success' : 'neutral'}>{enabled ? s.twoFaOn : s.twoFaOff}</Badge>
      </p>
      <p className="text-sm text-muted">{s.twoFaText}</p>
      {enabled ? <DisableForm /> : <SetupFlow />}
    </div>
  )
}

function SetupFlow() {
  const { t } = useI18n()
  const s = t.profile.security
  const router = useRouter()
  const [setup, setSetup] = useState<{ secret: string; qr: string } | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [pending, start] = useTransition()
  const [state, formAction] = useActionState(confirmTotp, null)
  const fe = state && !state.ok ? state.fieldErrors : undefined

  useEffect(() => {
    if (state?.ok) router.refresh()
  }, [state, router])

  if (!setup) {
    return (
      <div className="flex flex-col items-start gap-2">
        <FormError message={error} />
        <Button
          disabled={pending}
          aria-busy={pending}
          onClick={() =>
            start(async () => {
              const res = await startTotpSetup({})
              if (res.ok) {
                setSetup(res.data)
                setError(null)
              } else setError(res.error)
            })
          }
        >
          {s.start}
        </Button>
      </div>
    )
  }

  return (
    <div className="flex flex-col gap-5">
      <FormSuccess message={state?.ok ? s.enabledOk : null} />
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start">
        <div>
          <p className="mb-2 text-sm font-medium">{s.scanQr}</p>
          {/* data: URL generated server-side; no optimization possible or needed */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={setup.qr} alt={s.qrAlt} width={220} height={220} className="rounded-lg border border-border bg-white p-2" />
        </div>
        <div className="flex flex-col gap-2 text-sm">
          <p>{s.manualKey}</p>
          <code className="rounded-lg bg-surface-2 px-3 py-2 font-mono text-sm tracking-wider break-all">{setup.secret.match(/.{1,4}/g)?.join(' ')}</code>
          <CopyButton value={setup.secret} label={s.copyKey} />
        </div>
      </div>
      <form action={formAction} className="flex max-w-xs flex-col gap-3">
        <p className="text-sm font-medium">{s.enterCode}</p>
        <FormError message={state && !state.ok && !fe ? state.error : null} />
        <Field id="totp-code" label={s.code} error={fe?.code}>
          <Input
            id="totp-code"
            name="code"
            inputMode="numeric"
            autoComplete="one-time-code"
            maxLength={6}
            pattern="\d{6}"
            required
            className="text-center text-lg tracking-[0.4em]"
            aria-invalid={!!fe?.code}
          />
        </Field>
        <SubmitButton>{s.confirm}</SubmitButton>
      </form>
    </div>
  )
}

function DisableForm() {
  const { t } = useI18n()
  const s = t.profile.security
  const router = useRouter()
  const [state, formAction] = useActionState(disableTotp, null)
  const fe = state && !state.ok ? state.fieldErrors : undefined
  useEffect(() => {
    if (state?.ok) router.refresh()
  }, [state, router])
  return (
    <form action={formAction} className="flex max-w-md flex-col gap-3 rounded-lg border border-border p-4">
      <h3 className="font-medium">{s.disableTitle}</h3>
      <p className="text-sm text-muted">{s.disableText}</p>
      <FormError message={state && !state.ok && !fe ? state.error : null} />
      <FormSuccess message={state?.ok ? s.disabledOk : null} />
      <Field id="disable-password" label={s.password} error={fe?.password}>
        <Input id="disable-password" name="password" type="password" autoComplete="current-password" required aria-invalid={!!fe?.password} />
      </Field>
      <Field id="disable-code" label={s.code} error={fe?.code}>
        <Input id="disable-code" name="code" inputMode="numeric" autoComplete="one-time-code" maxLength={6} pattern="\d{6}" required aria-invalid={!!fe?.code} />
      </Field>
      <div>
        <SubmitButton variant="danger">{s.disable}</SubmitButton>
      </div>
    </form>
  )
}
