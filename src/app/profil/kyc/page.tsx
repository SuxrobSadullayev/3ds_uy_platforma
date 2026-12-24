import { KycForm } from '@/components/profile/kyc-form'
import { Badge } from '@/components/ui/badge'
import { Card, CardBody, CardHeader } from '@/components/ui/card'
import { requirePageUser } from '@/lib/auth/rbac'
import { fmt, formatDateTime } from '@/lib/format'
import { getLocale, getT } from '@/lib/i18n/server'
import { getLatestKyc } from '@/server/profile/queries'
import { KYC_DOCUMENT_TYPES, type KycDocumentType } from '@/server/profile/rules'

export const metadata = { title: 'Shaxsni tasdiqlash' }
export const dynamic = 'force-dynamic'

const TONE = { none: 'neutral', pending: 'warning', verified: 'success', rejected: 'danger' } as const

export default async function ProfileKycPage() {
  const user = await requirePageUser()
  const [t, locale, latest] = await Promise.all([getT(), getLocale(), getLatestKyc(user.id)])
  const k = t.profile.kyc
  const status = user.kycStatus
  const docType = (KYC_DOCUMENT_TYPES as readonly string[]).includes(latest?.documentType ?? '')
    ? k.types[latest?.documentType as KycDocumentType]
    : (latest?.documentType ?? '')
  return (
    <Card>
      <CardHeader title={k.title} description={k.text} />
      <CardBody className="flex flex-col gap-5">
        <p className="flex items-center gap-2 text-sm">
          <span className="font-medium">{k.statusLabel}:</span>
          <Badge tone={TONE[status]}>{k.statuses[status]}</Badge>
        </p>
        {status === 'pending' && latest ? (
          <p className="text-sm text-muted">{fmt(k.pendingText, { date: formatDateTime(latest.createdAt, locale) })}</p>
        ) : null}
        {status === 'verified' && latest ? <p className="text-sm text-muted">{fmt(k.verifiedText, { type: docType, last4: latest.documentLast4 })}</p> : null}
        {status === 'rejected' ? (
          <div className="text-sm text-muted">
            <p>{k.rejectedText}</p>
            {latest?.note ? <p className="mt-1">{fmt(k.reviewerNote, { note: latest.note })}</p> : null}
          </div>
        ) : null}
        {status === 'none' || status === 'rejected' ? <KycForm /> : null}
      </CardBody>
    </Card>
  )
}
