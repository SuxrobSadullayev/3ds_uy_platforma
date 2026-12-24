import { Gift, Users } from 'lucide-react'
import { CopyButton } from '@/components/profile/copy-button'
import { Card, CardBody, CardHeader, Stat } from '@/components/ui/card'
import { requirePageUser } from '@/lib/auth/rbac'
import { env } from '@/lib/env'
import { formatNumber } from '@/lib/format'
import { getT } from '@/lib/i18n/server'
import { getReferralStats } from '@/server/profile/queries'

export const metadata = { title: 'Taklif qilish' }
export const dynamic = 'force-dynamic'

export default async function ProfileReferralPage() {
  const user = await requirePageUser()
  const [t, stats] = await Promise.all([getT(), getReferralStats(user.id)])
  const r = t.profile.referral
  const link = `${env().APP_URL.replace(/\/$/, '')}/royxatdan-otish?ref=${encodeURIComponent(stats.code)}`
  return (
    <div className="flex flex-col gap-6">
      <div className="grid gap-4 sm:grid-cols-2">
        <Stat label={r.bonus} value={formatNumber(stats.bonusPoints, 0)} icon={<Gift />} />
        <Stat label={r.referred} value={formatNumber(stats.referred, 0)} icon={<Users />} />
      </div>
      <Card>
        <CardHeader title={r.title} description={r.text} />
        <CardBody className="flex flex-col gap-5">
          <div>
            <p className="mb-1.5 text-sm font-medium">{r.code}</p>
            <div className="flex flex-wrap items-center gap-3">
              <code className="rounded-lg bg-surface-2 px-3 py-2 font-mono text-lg tracking-widest">{stats.code}</code>
              <CopyButton value={stats.code} />
            </div>
          </div>
          <div>
            <label htmlFor="ref-link" className="mb-1.5 block text-sm font-medium">
              {r.link}
            </label>
            <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
              <input
                id="ref-link"
                readOnly
                value={link}
                className="h-10 w-full rounded-lg border border-border bg-surface-2 px-3 text-sm text-fg"
              />
              <CopyButton value={link} />
            </div>
          </div>
          <a
            href={`https://t.me/share/url?url=${encodeURIComponent(link)}&text=${encodeURIComponent(r.shareText)}`}
            target="_blank"
            rel="noopener noreferrer"
            className="self-start text-sm font-medium text-brand-600 hover:underline dark:text-brand-200"
          >
            {r.share} (Telegram)
          </a>
        </CardBody>
      </Card>
    </div>
  )
}
