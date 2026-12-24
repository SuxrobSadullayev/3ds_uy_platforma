import { ProductForm } from '@/components/bank/product-form'
import { ActionButton } from '@/components/realtor/action-button'
import { Badge } from '@/components/ui/badge'
import { Card, CardBody, EmptyState, PageHeader } from '@/components/ui/card'
import { fmt, formatMoney, formatNumber } from '@/lib/format'
import { getLocale, getT } from '@/lib/i18n/server'
import { setProductActive } from '@/server/bank/actions'
import { activeBankContext } from '@/server/bank/context'
import { listProducts } from '@/server/bank/queries'

export const metadata = { title: 'Ipoteka mahsulotlari' }

export default async function BankProductsPage() {
  const ctx = await activeBankContext()
  if (!ctx) return null
  const [t, locale, products] = await Promise.all([getT(), getLocale(), listProducts(ctx.org.id)])
  const p = t.bank.products
  return (
    <>
      <PageHeader title={p.title} description={p.subtitle} />
      <details className="mb-6 rounded-card border border-border bg-surface" open={products.length === 0}>
        <summary className="cursor-pointer px-5 py-4 font-medium">{p.add}</summary>
        <div className="border-t border-border p-5">
          <ProductForm />
        </div>
      </details>
      {products.length === 0 ? (
        <EmptyState title={p.empty} />
      ) : (
        <ul className="flex flex-col gap-4">
          {products.map((prod) => (
            <li key={prod.id}>
              <Card>
                <CardBody className="flex flex-col gap-4">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <h2 className="flex items-center gap-2 font-semibold">
                        {prod.name}
                        <Badge tone={prod.active ? 'success' : 'neutral'}>{prod.active ? p.active : p.inactive}</Badge>
                      </h2>
                      <p className="mt-1 text-sm text-muted">
                        {formatNumber(prod.annualRatePercent, 2)}% · {fmt(t.bank.apps.months, { n: prod.maxTermMonths })} · {p.minDown}: {prod.minDownPaymentPercent}% ·{' '}
                        {formatMoney(prod.maxAmount, locale)}
                      </p>
                    </div>
                    <ActionButton action={setProductActive} input={{ id: prod.id, active: !prod.active }} variant="outline" size="sm">
                      {prod.active ? p.deactivate : p.activate}
                    </ActionButton>
                  </div>
                  <details>
                    <summary className="cursor-pointer text-sm font-medium text-brand-600 dark:text-brand-200">{p.edit}</summary>
                    <div className="mt-4">
                      <ProductForm product={prod} />
                    </div>
                  </details>
                </CardBody>
              </Card>
            </li>
          ))}
        </ul>
      )}
    </>
  )
}
