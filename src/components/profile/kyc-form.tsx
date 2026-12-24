'use client'

import { useActionState } from 'react'
import { Field, FormError, FormSuccess, Input, Select } from '@/components/ui/form'
import { SubmitButton } from '@/components/ui/submit-button'
import { useI18n } from '@/lib/i18n/client'
import { submitKyc } from '@/server/profile/actions'
import { KYC_DOCUMENT_TYPES, KYC_FILE_MIME } from '@/server/profile/rules'

export function KycForm() {
  const { t } = useI18n()
  const k = t.profile.kyc
  const [state, formAction] = useActionState(submitKyc, null)
  const fe = state && !state.ok ? state.fieldErrors : undefined
  if (state?.ok) return <FormSuccess message={k.submitted} />
  return (
    <form action={formAction} className="flex max-w-lg flex-col gap-4" noValidate>
      <FormError message={state && !state.ok ? state.error : null} />
      <Field id="documentType" label={k.docType} error={fe?.documentType}>
        <Select id="documentType" name="documentType" defaultValue="" required aria-invalid={!!fe?.documentType}>
          <option value="" disabled>
            {k.chooseType}
          </option>
          {KYC_DOCUMENT_TYPES.map((d) => (
            <option key={d} value={d}>
              {k.types[d]}
            </option>
          ))}
        </Select>
      </Field>
      <Field id="documentNumber" label={k.number} error={fe?.documentNumber} hint={k.numberHint}>
        <Input
          id="documentNumber"
          name="documentNumber"
          autoComplete="off"
          maxLength={12}
          className="uppercase"
          required
          aria-invalid={!!fe?.documentNumber}
          aria-describedby={fe?.documentNumber ? 'documentNumber-error' : 'documentNumber-hint'}
        />
      </Field>
      <Field id="file" label={k.file} error={fe?.file} hint={k.fileHint}>
        <Input
          id="file"
          name="file"
          type="file"
          accept={KYC_FILE_MIME.join(',')}
          required
          className="h-auto py-2"
          aria-invalid={!!fe?.file}
          aria-describedby={fe?.file ? 'file-error' : 'file-hint'}
        />
      </Field>
      <div>
        <SubmitButton>{k.submit}</SubmitButton>
      </div>
    </form>
  )
}
