'use client'

import { MessageCircle } from 'lucide-react'
import { useRouter } from 'next/navigation'
import { useState, useTransition, type FormEvent } from 'react'
import { Button } from '@/components/ui/button'
import { Field, FormError, Textarea } from '@/components/ui/form'
import { useI18n } from '@/lib/i18n/client'
import { startConversation } from '@/server/chat/start'

/** "Write to seller": opens the conversation and jumps to the chat. */
export function ContactSeller({ propertyId, defaultMessage }: { propertyId: string; defaultMessage: string }) {
  const { t } = useI18n()
  const router = useRouter()
  const [error, setError] = useState<string | null>(null)
  const [pending, start] = useTransition()
  const onSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    const message = String(new FormData(e.currentTarget).get('message') ?? '').trim()
    if (!message) {
      setError(t.property.contact.empty)
      return
    }
    setError(null)
    start(async () => {
      const res = await startConversation(propertyId, message)
      if (res.ok) router.push(`/xabarlar/${res.data.conversationId}`)
      else setError(res.fieldErrors?.firstMessage ?? res.error)
    })
  }
  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-3" noValidate>
      <FormError message={error} />
      <Field id="contact-message" label={t.property.contact.label}>
        <Textarea id="contact-message" name="message" defaultValue={defaultMessage} maxLength={2000} required rows={3} />
      </Field>
      <Button type="submit" disabled={pending} aria-busy={pending}>
        <MessageCircle aria-hidden />
        {pending ? t.common.actions.loading : t.property.contact.submit}
      </Button>
    </form>
  )
}
