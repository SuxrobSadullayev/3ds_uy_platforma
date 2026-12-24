import { enabledProviders } from '@/server/payments/providers'
import { ArrowLeft, Box, ExternalLink, FileText, Rotate3d } from 'lucide-react'
import type { Metadata } from 'next'
import Image from 'next/image'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import type { ReactNode } from 'react'
import { LiveAuction } from '@/components/auction/live-auction'
import { RegisterForm } from '@/components/auction/register-form'
import { Badge } from '@/components/ui/badge'
import { ButtonLink } from '@/components/ui/button'
import { Card, CardBody, CardHeader } from '@/components/ui/card'
import type { SessionUser } from '@/lib/auth/session'
import { getCurrentUser } from '@/lib/auth/session'
import { fmt, formatDate, formatDateTime, formatMoney, formatNumber } from '@/lib/format'
import type { Dictionary } from '@/lib/i18n/dictionaries'
import { getLocale, getT } from '@/lib/i18n/server'
import { publicMediaUrl } from '@/lib/services/storage'
import { uuid } from '@/lib/validation/common'
import {
  canManage,
  canView,
  getAuction,
  getAuctionSnapshot,
  getLinkedProperty,
  getViewerState,
  listAuctionDocuments,
  type Auction,
  type ViewerState,
} from '@/server/auctions/queries'

export const dynamic = 'force-dynamic'

type Props = { params: Promise<{ id: string }> }

async function load(id: string) {
  if (!uuid.safeParse(id).success) return null
  const [a, user] = await Promise.all([getAuction(id), getCurrentUser()])
  if (!a || !canView(a, user)) return null
  return { a, user }
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id } = await params
  const [loaded, t] = await Promise.all([load(id), getT()])
  if (!loaded) return { title: t.auction.meta.title }
  return { title: `${loaded.a.title} — ${t.auction.meta.title}`, description: loaded.a.description.slice(0, 160) }
}

export default async function AuctionPage({ params }: Props) {
  const { id } = await params
  const loaded = await load(id)
  if (!loaded) notFound()
  const { a, user } = loaded
  const [t, locale, snapshot, property, docs, viewer] = await Promise.all([
    getT(),
    getLocale(),
    getAuctionSnapshot(a),
    a.propertyId ? getLinkedProperty(a.propertyId) : null,
    listAuctionDocuments(a.id),
    user ? getViewerState(a.id, user.id) : null,
  ])
  const images = property?.media.filter((m) => m.kind === 'image') ?? []
  const has3d = property?.media.some((m) => m.kind === 'model3d') ?? false
  const isParty = !!user && (user.role === 'super_admin' || user.id === a.createdById || user.id === a.winnerId)
  const canBid = !!viewer?.participant && viewer.participant.depositStatus === 'paid' && (a.status === 'live' || a.status === 'scheduled')

  return (
    <div className="mx-auto w-full max-w-7xl px-4 py-8">
      <Link href="/auktsion" className="mb-4 inline-flex items-center gap-1.5 text-sm text-muted hover:text-fg">
        <ArrowLeft className="size-4" aria-hidden />
        {t.auction.detail.back}
      </Link>
      <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-sm font-medium text-muted">{fmt(t.auction.card.lot, { n: a.lotNumber })}</p>
          <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">{a.title}</h1>
          <div className="mt-2 flex flex-wrap gap-2">
            <Badge tone="brand">{t.auction.types[a.type]}</Badge>
            {property ? <Badge>{property.region}</Badge> : null}
          </div>
        </div>
        {user && canManage(a, user) ? (
          <ButtonLink href={`/davlat-operator/auktsionlar/${a.id}`} variant="outline">
            {t.auction.detail.manage}
          </ButtonLink>
        ) : null}
      </div>

      {a.status === 'draft' ? <Notice>{t.auction.detail.draft}</Notice> : null}
      {a.status === 'cancelled' ? <Notice>{t.auction.detail.cancelled}</Notice> : null}

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          {images.length > 0 ? (
            <section aria-label={t.auction.detail.gallery}>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                {images.slice(0, 5).map((m, i) => (
                  <div key={m.id} className={`relative overflow-hidden rounded-lg bg-surface-2 ${i === 0 ? 'col-span-2 row-span-2 aspect-[4/3]' : 'aspect-[4/3]'}`}>
                    <Image
                      src={publicMediaUrl(m.storageKey)}
                      alt={`${property?.title ?? a.title} — ${fmt(t.auction.detail.photo, { n: i + 1 })}`}
                      fill
                      priority={i === 0}
                      sizes={i === 0 ? '(min-width: 1024px) 33vw, 100vw' : '(min-width: 1024px) 16vw, 50vw'}
                      className="object-cover"
                    />
                  </div>
                ))}
              </div>
            </section>
          ) : null}

          <Card>
            <CardHeader title={t.auction.detail.description} />
            <CardBody>
              <p className="whitespace-pre-line leading-relaxed">{a.description}</p>
            </CardBody>
          </Card>

          <Card>
            <CardHeader title={t.auction.detail.terms} />
            <CardBody>
              <dl className="grid gap-x-6 gap-y-3 text-sm sm:grid-cols-2">
                <Row label={t.auction.detail.lot} value={a.lotNumber} />
                <Row label={t.auction.detail.type} value={t.auction.types[a.type]} />
                <Row label={t.auction.detail.startsAt} value={formatDateTime(a.startsAt, locale)} />
                <Row label={t.auction.detail.endsAt} value={formatDateTime(snapshot.endsAt, locale)} />
                <Row label={t.auction.detail.startingPrice} value={formatMoney(a.startingPrice, locale)} />
                <Row label={t.auction.detail.minIncrement} value={a.type === 'sealed' ? t.auction.detail.none : formatMoney(a.minIncrement, locale)} />
                <Row label={t.auction.detail.deposit} value={formatMoney(a.depositAmount, locale)} />
                <Row label={t.auction.detail.fee} value={a.participationFee > 0 ? formatMoney(a.participationFee, locale) : t.auction.detail.none} />
                <Row
                  label={t.auction.detail.antiSniping}
                  value={a.type === 'open' && a.antiSnipingSeconds > 0 ? fmt(t.auction.detail.antiSnipingValue, { n: a.antiSnipingSeconds }) : t.auction.detail.none}
                />
              </dl>
            </CardBody>
          </Card>

          {property ? (
            <Card>
              <CardHeader
                title={t.auction.detail.property}
                description={property.title}
                action={
                  <ButtonLink href={`/mulklar/${property.id}`} variant="outline" size="sm">
                    {t.auction.detail.viewProperty}
                  </ButtonLink>
                }
              />
              <CardBody className="space-y-4">
                <dl className="grid gap-x-6 gap-y-3 text-sm sm:grid-cols-2">
                  <Row label={t.auction.detail.address} value={`${property.region}, ${property.district}, ${property.address}`} />
                  <Row label={t.auction.detail.area} value={`${formatNumber(property.areaM2)} ${t.common.units.m2}`} />
                  <Row label={t.auction.detail.rooms} value={String(property.rooms)} />
                  {property.floor !== null ? (
                    <Row label={t.auction.detail.floor} value={property.totalFloors ? `${property.floor} / ${property.totalFloors}` : String(property.floor)} />
                  ) : null}
                  {property.yearBuilt !== null ? <Row label={t.auction.detail.yearBuilt} value={String(property.yearBuilt)} /> : null}
                  {property.cadastralNumber ? <Row label={t.auction.detail.cadastral} value={property.cadastralNumber} /> : null}
                </dl>
                {has3d || property.tour360Url ? (
                  <div className="flex flex-wrap gap-2">
                    {has3d ? (
                      <ButtonLink href={`/mulklar/${property.id}#model-3d`} variant="secondary" size="sm">
                        <Box aria-hidden />
                        {t.auction.detail.model3d}
                      </ButtonLink>
                    ) : null}
                    {property.tour360Url ? (
                      <a
                        href={property.tour360Url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex h-8 items-center gap-2 rounded-lg bg-surface-2 px-3 text-sm font-medium hover:bg-border"
                      >
                        <Rotate3d className="size-4" aria-hidden />
                        {t.auction.detail.tour360}
                        <ExternalLink className="size-3.5" aria-hidden />
                      </a>
                    ) : null}
                  </div>
                ) : null}
              </CardBody>
            </Card>
          ) : null}

          <Card>
            <CardHeader title={t.auction.detail.rules} />
            <CardBody>
              <ul className="list-disc space-y-1.5 pl-5 text-sm leading-relaxed">
                {[...t.auction.rules[a.type], ...t.auction.rules.common].map((r) => (
                  <li key={r}>{r}</li>
                ))}
              </ul>
            </CardBody>
          </Card>

          <Card>
            <CardHeader title={t.auction.detail.documents} />
            <CardBody>
              {docs.length === 0 ? (
                <p className="text-sm text-muted">{t.auction.detail.noDocuments}</p>
              ) : (
                <ul className="divide-y divide-border">
                  {docs.map((d) => (
                    <li key={d.id} className="flex items-center justify-between gap-3 py-2 text-sm">
                      <span className="flex min-w-0 items-center gap-2">
                        <FileText className="size-4 shrink-0 text-muted" aria-hidden />
                        <span className="min-w-0">
                          <span className="block truncate font-medium">{d.title}</span>
                          <span className="text-xs text-muted">{formatDate(d.createdAt, locale)}</span>
                        </span>
                      </span>
                      {isParty ? (
                        <ButtonLink href={`/bitimlar/hujjat/${d.id}`} variant="outline" size="sm">
                          {t.auction.detail.documentOpen}
                        </ButtonLink>
                      ) : (
                        <span className="text-xs text-muted">{t.auction.detail.documentPartiesOnly}</span>
                      )}
                    </li>
                  ))}
                </ul>
              )}
            </CardBody>
          </Card>
        </div>

        <aside className="space-y-6 lg:sticky lg:top-20 lg:self-start">
          <LiveAuction initial={snapshot} viewer={{ canBid, alias: viewer?.participant?.alias ?? null, myBid: a.type === 'sealed' ? (viewer?.myBid?.amount ?? null) : null }} />
          <Participation a={a} user={user} viewer={viewer} t={t} />
        </aside>
      </div>
    </div>
  )
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-muted">{label}</dt>
      <dd className="font-medium">{value}</dd>
    </div>
  )
}

function Notice({ children }: { children: ReactNode }) {
  return <p className="mb-6 rounded-lg border border-border bg-surface-2 px-4 py-3 text-sm">{children}</p>
}

/** Registration / deposit state of the current viewer. */
async function Participation({ a, user, viewer, t }: { a: Auction; user: SessionUser | null; viewer: ViewerState | null; t: Dictionary }) {
  const open = a.status === 'scheduled' || a.status === 'live'
  const r = t.auction.register
  let body: ReactNode = null
  const p = viewer?.participant
  if (p && p.depositStatus === 'paid') {
    body = (
      <>
        <p className="font-medium text-success">{r.registered}</p>
        <p className="text-sm text-muted">{fmt(r.alias, { alias: p.alias })}</p>
      </>
    )
  } else if (p && p.depositStatus === 'refunded') body = <p className="text-sm">{r.refunded}</p>
  else if (p && p.depositStatus === 'forfeited') body = <p className="text-sm">{r.forfeited}</p>
  else if (!open) body = a.status === 'draft' ? null : <p className="text-sm text-muted">{r.closed}</p>
  else if (!user) {
    body = (
      <>
        <p className="text-sm">{r.loginRequired}</p>
        <ButtonLink href={`/kirish?next=${encodeURIComponent(`/auktsion/${a.id}`)}`} className="w-full">
          {r.login}
        </ButtonLink>
      </>
    )
  } else if (user.id === a.createdById) body = <p className="text-sm text-muted">{r.organizer}</p>
  else if (user.role !== 'buyer' && user.role !== 'investor') body = <p className="text-sm text-muted">{r.roleOnly}</p>
  else if (user.kycStatus !== 'verified') {
    body = (
      <>
        <p className="text-sm">{r.kycRequired}</p>
        <ButtonLink href="/profil#kyc" variant="outline" className="w-full">
          {r.kycLink}
        </ButtonLink>
      </>
    )
  } else {
    const providers = await enabledProviders()
    body =
      providers.length === 0 ? (
        <p className="text-sm text-muted">{r.noProviders}</p>
      ) : (
        <>
          {p ? <p className="text-sm font-medium text-warning">{r.pending}</p> : null}
          <RegisterForm auctionId={a.id} deposit={a.depositAmount} fee={a.participationFee} providers={providers} retry={!!p} />
        </>
      )
  }
  if (!body) return null
  return (
    <Card>
      <CardHeader title={r.title} />
      <CardBody className="space-y-3">{body}</CardBody>
    </Card>
  )
}
