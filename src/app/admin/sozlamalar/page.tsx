import { SettingsForm } from '@/components/admin/settings-form'
import { Card, CardBody, PageHeader } from '@/components/ui/card'
import { requirePageUser } from '@/lib/auth/rbac'
import { fmt, formatDateTime } from '@/lib/format'
import { getLocale, getT } from '@/lib/i18n/server'
import { availableProviders } from '@/lib/services/payments'
import { getSettings } from '@/lib/services/settings'
import { settingsMeta } from '@/server/admin/queries'

export const dynamic = 'force-dynamic'

export default async function AdminSettings() {
  await requirePageUser('super_admin')
  const [t, locale, value, meta] = await Promise.all([getT(), getLocale(), getSettings(), settingsMeta()])
  const s = t.admin.settings
  return (
    <div className="max-w-3xl">
      <PageHeader
        title={s.title}
        description={s.subtitle}
      />
      {meta ? (
        <p className="mb-4 text-sm text-muted">
          {fmt(s.updatedAt, { time: formatDateTime(meta.updatedAt, locale) })}
          {meta.email ? ` · ${meta.email}` : ''}
        </p>
      ) : null}
      <Card>
        <CardBody>
          <SettingsForm value={value} configured={availableProviders()} />
        </CardBody>
      </Card>
    </div>
  )
}
