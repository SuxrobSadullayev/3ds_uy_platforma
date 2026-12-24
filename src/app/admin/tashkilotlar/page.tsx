import { ActionForm } from '@/components/admin/action-form'
import { FilterForm } from '@/components/admin/filter-form'
import { Pagination } from '@/components/admin/pagination'
import { statusTone } from '@/components/admin/tones'
import { Badge } from '@/components/ui/badge'
import { Card, CardBody, EmptyState, PageHeader } from '@/components/ui/card'
import { Field, Input, Select } from '@/components/ui/form'
import { tashkentDateKey } from '@/lib/admin/period'
import { PAGE_SIZE, parsePage, pickEnum, pickString } from '@/lib/admin/shape'
import { requirePageUser } from '@/lib/auth/rbac'
import { schema } from '@/lib/db'
import { formatDate, formatPhone } from '@/lib/format'
import { getLocale, getT } from '@/lib/i18n/server'
import { activateOrganization, blockOrganization, setOrganizationPlan } from '@/server/admin/actions'
import { listOrganizations } from '@/server/admin/queries'

type SP = Promise<Record<string, string | string[] | undefined>>

/** planUntil is stored as the exclusive end (next Tashkent midnight); show the inclusive last day. */
function planUntilInput(d: Date | null): string {
  return d ? tashkentDateKey(new Date(d.getTime() - 1)) : ''
}

export default async function AdminOrganizations({ searchParams }: { searchParams: SP }) {
  await requirePageUser('super_admin')
  const sp = await searchParams
  const f = {
    q: pickString(sp.q, 100),
    type: pickEnum(sp.type, schema.organizationType.enumValues),
    status: pickEnum(sp.status, schema.organizationStatus.enumValues),
    page: parsePage(sp.page),
  }
  const [t, locale, { rows, total }] = await Promise.all([getT(), getLocale(), listOrganizations(f)])
  const o = t.admin.orgs
  const none = t.admin.common.none
  return (
    <>
      <PageHeader title={o.title} description={o.subtitle} />
      <p className="mb-4 text-sm text-muted">{o.blockNote}</p>
      <FilterForm basePath="/admin/tashkilotlar">
        <Field id="q" label={t.admin.users.search} className="min-w-56 flex-1">
          <Input id="q" name="q" type="search" defaultValue={f.q} placeholder={o.searchPlaceholder} />
        </Field>
        <Field id="type" label={o.type}>
          <Select id="type" name="type" defaultValue={f.type ?? ''}>
            <option value="">{t.admin.common.all}</option>
            {schema.organizationType.enumValues.map((v) => (
              <option key={v} value={v}>{t.admin.orgTypes[v]}</option>
            ))}
          </Select>
        </Field>
        <Field id="status" label={o.status}>
          <Select id="status" name="status" defaultValue={f.status ?? ''}>
            <option value="">{t.admin.common.all}</option>
            {schema.organizationStatus.enumValues.map((v) => (
              <option key={v} value={v}>{t.admin.orgStatus[v]}</option>
            ))}
          </Select>
        </Field>
      </FilterForm>

      {rows.length === 0 ? (
        <EmptyState title={o.empty} />
      ) : (
        <ul className="flex flex-col gap-4">
          {rows.map((org) => (
            <li key={org.id}>
              <Card>
                <CardBody className="grid gap-5 lg:grid-cols-[1fr_auto_auto]">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="text-lg font-semibold">{org.name}</h2>
                      <Badge tone={statusTone(org.status)}>{t.admin.orgStatus[org.status]}</Badge>
                      <Badge>{t.admin.orgTypes[org.type]}</Badge>
                    </div>
                    <dl className="mt-2 grid grid-cols-2 gap-x-6 gap-y-1 text-sm sm:grid-cols-3">
                      <div><dt className="text-muted">{o.tin}</dt><dd className="font-mono">{org.tin}</dd></div>
                      <div><dt className="text-muted">{t.admin.users.phone}</dt><dd>{org.phone ? formatPhone(org.phone) : none}</dd></div>
                      <div><dt className="text-muted">{o.contract}</dt><dd>{org.contractSignedAt ? formatDate(org.contractSignedAt, locale) : none}</dd></div>
                      <div><dt className="text-muted">{o.plan}</dt><dd>{t.admin.plans[org.plan]}</dd></div>
                      <div><dt className="text-muted">{o.planUntil}</dt><dd>{org.planUntil ? planUntilInput(org.planUntil) : none}</dd></div>
                      <div><dt className="text-muted">{o.members} / {o.activeListings}</dt><dd>{org.members} / {org.activeListings}</dd></div>
                    </dl>
                  </div>
                  <ActionForm action={setOrganizationPlan} hidden={{ orgId: org.id }} submitLabel={o.savePlan} variant="outline" success={o.planSaved} className="min-w-52">
                    <Field id={`plan-${org.id}`} label={o.plan}>
                      <Select id={`plan-${org.id}`} name="plan" defaultValue={org.plan}>
                        {schema.subscriptionPlan.enumValues.map((p) => (
                          <option key={p} value={p}>{t.admin.plans[p]}</option>
                        ))}
                      </Select>
                    </Field>
                    <Field id={`until-${org.id}`} label={o.planUntil}>
                      <Input id={`until-${org.id}`} name="planUntil" type="date" defaultValue={planUntilInput(org.planUntil)} />
                    </Field>
                  </ActionForm>
                  <div className="flex flex-col gap-3">
                    {org.status !== 'active' ? (
                      <ActionForm action={activateOrganization} hidden={{ orgId: org.id }} submitLabel={o.activate} variant="accent" confirm={o.activateConfirm} success={o.activated} />
                    ) : null}
                    {org.status !== 'blocked' ? (
                      <ActionForm action={blockOrganization} hidden={{ orgId: org.id }} submitLabel={o.block} variant="danger" confirm={o.blockConfirm} success={o.blocked} />
                    ) : null}
                  </div>
                </CardBody>
              </Card>
            </li>
          ))}
        </ul>
      )}
      <Pagination basePath="/admin/tashkilotlar" params={{ q: f.q, type: f.type, status: f.status }} page={f.page} total={total} pageSize={PAGE_SIZE} />
    </>
  )
}
