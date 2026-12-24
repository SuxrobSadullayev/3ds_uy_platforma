'use client'

import Link from 'next/link'
import { useActionState, useEffect, useRef } from 'react'
import { Field, FormError, FormSuccess, Input, Textarea } from '@/components/ui/form'
import { SubmitButton } from '@/components/ui/submit-button'
import { useI18n } from '@/lib/i18n/client'
import { sendContactMessage } from '@/server/contact/actions'

export function ContactForm() {
  const { t } = useI18n()
  const f = t.legal.contact.form
  const [state, formAction] = useActionState(sendContactMessage, null)
  const formRef = useRef<HTMLFormElement>(null)
  const fe = state && !state.ok ? state.fieldErrors : undefined

  useEffect(() => {
    if (state?.ok) formRef.current?.reset()
  }, [state])

  const [before, after] = f.privacy.split('{link}')

  return (
    <form ref={formRef} action={formAction} className="flex flex-col gap-4" noValidate>
      <div aria-live="polite">
        <FormError message={state && !state.ok ? state.error : null} />
        <FormSuccess message={state?.ok ? f.success : null} />
      </div>
      <Field id="contact-name" label={f.name} error={fe?.name}>
        <Input id="contact-name" name="name" autoComplete="name" required maxLength={100} aria-invalid={!!fe?.name} aria-describedby={fe?.name ? 'contact-name-error' : undefined} />
      </Field>
      <Field id="contact-contact" label={f.contact} error={fe?.contact} hint={f.contactHint}>
        <Input
          id="contact-contact"
          name="contact"
          autoComplete="email"
          required
          maxLength={254}
          aria-invalid={!!fe?.contact}
          aria-describedby={fe?.contact ? 'contact-contact-error' : 'contact-contact-hint'}
        />
      </Field>
      <Field id="contact-message" label={f.message} error={fe?.message}>
        <Textarea id="contact-message" name="message" rows={6} required maxLength={2000} aria-invalid={!!fe?.message} aria-describedby={fe?.message ? 'contact-message-error' : undefined} />
      </Field>
      {/* honeypot: hidden from people and assistive tech, bots fill it */}
      <div className="absolute -left-[9999px] h-px w-px overflow-hidden" aria-hidden="true">
        <label htmlFor="contact-website">{f.honeypot}</label>
        <input id="contact-website" name="website" type="text" tabIndex={-1} autoComplete="off" />
      </div>
      <p className="text-xs text-muted">
        {before}
        <Link href="/maxfiylik" className="text-brand-600 underline dark:text-brand-200">
          {f.privacyLink}
        </Link>
        {after}
      </p>
      <SubmitButton size="lg" className="self-start">
        {f.submit}
      </SubmitButton>
    </form>
  )
}
