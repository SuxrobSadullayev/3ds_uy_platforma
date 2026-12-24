'use client'

import { useActionState } from 'react'
import { Field, FormError, FormSuccess, Select, Textarea, Input } from '@/components/ui/form'
import { SubmitButton } from '@/components/ui/submit-button'
import { APPOINTMENT_MAX_DAYS_AHEAD, APPOINTMENT_SLOTS, tashkentParts } from '@/lib/catalog/appointments'
import { fmt, formatDateTime } from '@/lib/format'
import { useI18n } from '@/lib/i18n/client'
import { requestAppointment } from '@/server/appointments/actions'

/** "Book a viewing": Tashkent date + 30-minute slot + note. The host confirms; confirmation goes out by SMS/email. */
export function BookingForm({ propertyId }: { propertyId: string }) {
  const { t, locale } = useI18n()
  const [state, formAction] = useActionState(requestAppointment, null)
  const fe = state && !state.ok ? state.fieldErrors : undefined
  const now = new Date()
  const minDate = tashkentParts(now).date
  const maxDate = tashkentParts(new Date(now.getTime() + APPOINTMENT_MAX_DAYS_AHEAD * 86_400_000)).date
  if (state?.ok) {
    return <FormSuccess message={fmt(t.property.booking.success, { when: formatDateTime(state.data.scheduledAt, locale) })} />
  }
  return (
    <form action={formAction} className="flex flex-col gap-3" noValidate>
      <FormError message={state && !state.ok && !fe ? state.error : null} />
      <input type="hidden" name="propertyId" value={propertyId} />
      <div className="grid grid-cols-2 gap-3">
        <Field id="booking-date" label={t.property.booking.date} error={fe?.date}>
          <Input id="booking-date" name="date" type="date" min={minDate} max={maxDate} required aria-invalid={!!fe?.date} />
        </Field>
        <Field id="booking-time" label={t.property.booking.time} error={fe?.time}>
          <Select id="booking-time" name="time" required defaultValue="" aria-invalid={!!fe?.time}>
            <option value="" disabled>
              {t.property.booking.pickTime}
            </option>
            {APPOINTMENT_SLOTS.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </Select>
        </Field>
      </div>
      <Field id="booking-note" label={t.property.booking.note} error={fe?.note} hint={t.property.booking.hint}>
        <Textarea id="booking-note" name="note" maxLength={500} rows={2} aria-invalid={!!fe?.note} />
      </Field>
      <SubmitButton variant="accent">{t.property.booking.submit}</SubmitButton>
    </form>
  )
}
