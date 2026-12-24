import { Building2, CalendarClock, Camera, Gavel, KeyRound, Landmark, MapPin, Phone, ShieldCheck } from 'lucide-react'
import type { Metadata } from 'next'
import Image from 'next/image'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { after } from 'next/server'
import { CompareButton } from '@/components/catalog/compare-button'
import { CompareTray } from '@/components/catalog/compare-tray'
import { StartDealButton } from '@/components/deals/start-deal-button'
import { WatchPropertyButton } from '@/components/investor/watch-property-button'
import { AssignRealtorForm } from '@/components/realtor/assign-realtor-form'
import { FavoriteButton } from '@/components/catalog/favorite-button'
import { PropertyCard } from '@/components/catalog/property-card'
import { BookingForm } from '@/components/property/booking-form'
import { ContactSeller } from '@/components/property/contact-seller'
import { Gallery } from '@/components/property/gallery'
import { PanoramaSection } from '@/components/property/panorama-section'
import { PriceHistoryChart } from '@/components/property/price-history-chart'
import { Badge } from '@/components/ui/badge'
import { ButtonLink } from '@/components/ui/button'
import { Card, CardBody, CardHeader } from '@/components/ui/card'
import { ModelViewer } from '@/components/viewer3d/lazy'
import { TourEmbed } from '@/components/viewer3d/tour-embed'
import { clientInfo, getCurrentUser } from '@/lib/auth/session'
import { isAllowedTourUrl, isUuid } from '@/lib/catalog/pricing'
import { and, eq } from 'drizzle-orm'
import { getDb, schema } from '@/lib/db'
import { env } from '@/lib/env'
import { fmt, formatDate, formatMoney, formatNumber, formatPhone } from '@/lib/format'
import { getLocale, getT } from '@/lib/i18n/server'
import { recordPropertyView } from '@/server/properties/events'
import { getPropertyForPage } from '@/server/properties/queries'
import { propertyRealtors } from '@/server/realtor/queries'

type Params = Promise<{ id: string }>

async function load(id: string) {
  if (!isUuid(id)) return null
  return getPropertyForPage(id, await getCurrentUser())
}

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { id } = await params
  const data = await load(id)
  if (!data) return { title: (await getT()).common.errors.notFoundTitle, robots: { index: false } }
  const { property, item } = data
  const description = property.description.replace(/\s+/g, ' ').slice(0, 160)
  return {
    title: property.title,
    description,
    alternates: { canonical: `/mulklar/${id}` },
    robots: property.status === 'active' ? undefined : { index: false, follow: false },
    openGraph: {
      type: 'website',
      title: property.title,
      description,
      url: `/mulklar/${id}`,
      images: item.coverUrl ? [{ url: item.coverUrl, alt: property.title }] : undefined,
    },
  }
}

export default async function PropertyPage({ params }: { params: Params }) {
  const { id } = await params
  const [data, t, locale, user] = await Promise.all([load(id), getT(), getLocale(), getCurrentUser()])
  if (!data) notFound()
  const { property: p, item, media, seller, viewer, auction, similar, priceHistory } = data
  const tp = t.property
  const isActive = p.status === 'active'
  const canBuy = isActive && p.dealType === 'sale' && viewer !== null && !viewer.isOwner
  const isInvestor = isActive && user?.role === 'investor'
  const [watching, realtors] = await Promise.all([
    isInvestor && user
      ? getDb()
          .select({ id: schema.watchlist.id })
          .from(schema.watchlist)
          .where(and(eq(schema.watchlist.userId, user.id), eq(schema.watchlist.propertyId, p.id)))
          .limit(1)
          .then((r) => r.length > 0)
      : Promise.resolve(false),
    viewer?.isOwner ? propertyRealtors([p.id]) : Promise.resolve([]),
  ])

  if (p.status === 'active') {
    const { ip } = await clientInfo()
    after(() => recordPropertyView({ propertyId: p.id, ownerId: p.ownerId, viewerId: viewer?.id ?? null, ip }).catch((e: unknown) => console.error('[property] view count failed', e)))
  }

  const images = media.filter((m) => m.kind === 'image')
  const model = media.find((m) => m.kind === 'model3d')
  const panoramas = media.filter((m) => m.kind === 'panorama')
  const floorplans = media.filter((m) => m.kind === 'floorplan')
  const videos = media.filter((m) => m.kind === 'video')
  const tourUrl = isAllowedTourUrl(p.tour360Url) ? p.tour360Url : null
  const perMonth = p.dealType === 'rent' ? t.common.units.perMonth : ''
  const discounted = item.price < item.originalPrice
  const cameraUrl = p.constructionCameraUrl?.startsWith('https://') ? p.constructionCameraUrl : null
  const showConstruction = p.type === 'under_construction' || p.constructionStage !== null || p.constructionPercent !== null
  const pct = Math.min(100, Math.max(0, p.constructionPercent ?? 0))
  const appUrl = env().APP_URL.replace(/\/$/, '')
  const abs = (u: string) => (u.startsWith('http') ? u : `${appUrl}${u}`)

  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'RealEstateListing',
    name: p.title,
    description: p.description.slice(0, 5000),
    url: `${appUrl}/mulklar/${p.id}`,
    image: images.slice(0, 10).map((m) => abs(m.url)),
    datePosted: (p.publishedAt ?? p.createdAt).toISOString(),
    contentLocation: {
      '@type': 'Place',
      address: { '@type': 'PostalAddress', streetAddress: p.address, addressLocality: p.district, addressRegion: p.region, addressCountry: 'UZ' },
      ...(p.lat !== null && p.lng !== null ? { geo: { '@type': 'GeoCoordinates', latitude: p.lat, longitude: p.lng } } : {}),
    },
    offers: {
      '@type': 'Offer',
      price: item.price,
      priceCurrency: 'UZS',
      businessFunction: p.dealType === 'rent' ? 'http://purl.org/goodrelations/v1#LeaseOut' : 'http://purl.org/goodrelations/v1#Sell',
      availability: p.status === 'active' ? 'https://schema.org/InStock' : 'https://schema.org/SoldOut',
      ...(item.discountUntil ? { priceValidUntil: item.discountUntil.slice(0, 10) } : {}),
    },
    floorSize: { '@type': 'QuantitativeValue', value: p.areaM2, unitCode: 'MTK' },
    numberOfRooms: p.rooms,
  }

  const details: [string, string | null][] = [
    [tp.details.type, t.common.propertyTypes[p.type]],
    [tp.details.dealType, t.common.dealTypes[p.dealType]],
    [tp.details.area, `${formatNumber(p.areaM2)} ${t.common.units.m2}`],
    [tp.details.rooms, p.rooms > 0 ? String(p.rooms) : null],
    [tp.details.floor, p.floor !== null ? `${p.floor}${p.totalFloors ? ` / ${p.totalFloors}` : ''}` : null],
    [tp.details.yearBuilt, p.yearBuilt ? String(p.yearBuilt) : null],
    [tp.details.region, p.region],
    [tp.details.district, p.district],
    [tp.details.address, p.address],
    [tp.details.cadastral, p.cadastralNumber],
    [tp.details.published, p.publishedAt ? formatDate(p.publishedAt, locale) : null],
    [tp.details.views, formatNumber(p.viewsCount, 0)],
  ]

  return (
    <div className="mx-auto max-w-7xl px-4 py-6">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, '\\u003c') }} />
      <nav aria-label={tp.breadcrumb} className="mb-4 text-sm text-muted">
        <ol className="flex flex-wrap items-center gap-1">
          <li>
            <Link href="/mulklar" className="hover:text-fg hover:underline">
              {t.common.nav.catalog}
            </Link>
          </li>
          <li aria-hidden>/</li>
          <li aria-current="page" className="truncate text-fg">
            {p.title}
          </li>
        </ol>
      </nav>

      {p.status !== 'active' ? (
        <div role="status" className="mb-4 rounded-lg border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-900 dark:border-amber-800 dark:bg-amber-950 dark:text-amber-100">
          {fmt(tp.notPublic, { status: t.common.status[p.status] })}
          {p.moderationNote ? <span className="mt-1 block">{p.moderationNote}</span> : null}
        </div>
      ) : null}

      <header className="mb-6 flex flex-col gap-3 md:flex-row md:items-start md:justify-between">
        <div>
          <div className="mb-2 flex flex-wrap gap-1.5">
            {item.featured ? <Badge tone="warning">{t.catalog.badges.featured}</Badge> : null}
            {item.has3d ? <Badge tone="brand">{t.catalog.badges.model3d}</Badge> : null}
            {item.has360 ? <Badge tone="brand">{t.catalog.badges.tour360}</Badge> : null}
            {p.r2oEnabled ? <Badge tone="success">{t.catalog.badges.r2o}</Badge> : null}
            {p.mortgageAvailable ? <Badge tone="success">{t.catalog.badges.mortgage}</Badge> : null}
            {auction ? <Badge tone="danger">{t.catalog.badges.auction}</Badge> : null}
          </div>
          <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">{p.title}</h1>
          <p className="mt-1 flex items-center gap-1 text-muted">
            <MapPin className="size-4 shrink-0" aria-hidden />
            {p.address}, {p.district}, {p.region}
          </p>
        </div>
        {p.status === 'active' ? (
          <div className="flex flex-wrap items-start gap-2">
            <FavoriteButton propertyId={p.id} initial={item.isFavorite} withLabel />
            <CompareButton propertyId={p.id} withLabel className="h-10 px-3 text-sm" />
          </div>
        ) : null}
      </header>

      <div className="grid gap-8 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        <div className="flex min-w-0 flex-col gap-8">
          {images.length > 0 ? (
            <Gallery images={images.map((m) => ({ id: m.id, url: m.url }))} title={p.title} />
          ) : (
            <div className="flex aspect-[16/10] items-center justify-center rounded-card border border-border bg-surface-2 text-muted">
              <Building2 className="size-16" aria-hidden />
              <span className="sr-only">{t.catalog.card.noPhoto}</span>
            </div>
          )}

          {model ? (
            <section aria-labelledby="h-3d">
              <h2 id="h-3d" className="mb-3 text-xl font-semibold">
                {tp.sections.model3d}
              </h2>
              <ModelViewer url={model.url} annotations={model.annotations} title={p.title} />
            </section>
          ) : null}

          {tourUrl || panoramas.length > 0 ? (
            <section aria-labelledby="h-360">
              <h2 id="h-360" className="mb-3 text-xl font-semibold">
                {tp.sections.tour360}
              </h2>
              {tourUrl ? (
                <TourEmbed url={tourUrl} title={`${tp.sections.tour360}: ${p.title}`} />
              ) : (
                <PanoramaSection items={panoramas.map((m) => ({ id: m.id, url: m.url, mimeType: m.mimeType }))} title={p.title} />
              )}
            </section>
          ) : null}

          {floorplans.length > 0 ? (
            <section aria-labelledby="h-plan">
              <h2 id="h-plan" className="mb-3 text-xl font-semibold">
                {tp.sections.floorplan}
              </h2>
              <ul className="grid gap-4 sm:grid-cols-2">
                {floorplans.map((f, i) => (
                  <li key={f.id}>
                    <a href={f.url} target="_blank" rel="noopener" className="block overflow-hidden rounded-card border border-border bg-white">
                      <Image src={f.url} alt={fmt(tp.floorplanAlt, { n: i + 1 })} width={800} height={600} unoptimized={f.mimeType === 'image/svg+xml'} className="h-auto w-full object-contain" />
                      <span className="sr-only">{tp.openFull}</span>
                    </a>
                  </li>
                ))}
              </ul>
            </section>
          ) : null}

          {videos.length > 0 ? (
            <section aria-labelledby="h-video">
              <h2 id="h-video" className="mb-3 text-xl font-semibold">
                {tp.sections.video}
              </h2>
              <div className="flex flex-col gap-4">
                {videos.map((v) => (
                  <video key={v.id} src={v.url} controls preload="metadata" playsInline className="w-full rounded-card border border-border bg-black">
                    <a href={v.url}>{t.common.actions.download}</a>
                  </video>
                ))}
              </div>
            </section>
          ) : null}

          <section aria-labelledby="h-desc">
            <h2 id="h-desc" className="mb-3 text-xl font-semibold">
              {tp.sections.description}
            </h2>
            <p className="whitespace-pre-line leading-relaxed">{p.description}</p>
          </section>

          <section aria-labelledby="h-details">
            <h2 id="h-details" className="mb-3 text-xl font-semibold">
              {tp.sections.details}
            </h2>
            <dl className="grid gap-x-6 gap-y-3 rounded-card border border-border bg-surface p-5 sm:grid-cols-2">
              {details
                .filter((d): d is [string, string] => d[1] !== null)
                .map(([k, v]) => (
                  <div key={k} className="flex justify-between gap-4 border-b border-border pb-2 last:border-0 sm:[&:nth-last-child(2)]:border-0">
                    <dt className="text-muted">{k}</dt>
                    <dd className="text-right font-medium">{v}</dd>
                  </div>
                ))}
            </dl>
          </section>

          {showConstruction ? (
            <section aria-labelledby="h-construction">
              <h2 id="h-construction" className="mb-3 text-xl font-semibold">
                {tp.sections.construction}
              </h2>
              <Card>
                <CardBody className="flex flex-col gap-3">
                  {p.constructionStage ? (
                    <p>
                      <span className="text-muted">{tp.construction.stage}: </span>
                      <span className="font-medium">{p.constructionStage}</span>
                    </p>
                  ) : null}
                  {p.constructionPercent !== null ? (
                    <div>
                      <div className="mb-1 flex justify-between text-sm">
                        <span id="construction-label">{tp.construction.progress}</span>
                        <span className="font-semibold tabular-nums">{pct}%</span>
                      </div>
                      <div role="progressbar" aria-labelledby="construction-label" aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct} className="h-3 overflow-hidden rounded-full bg-surface-2">
                        <div className="h-full rounded-full bg-accent-600" style={{ width: `${pct}%` }} />
                      </div>
                    </div>
                  ) : null}
                  {cameraUrl ? (
                    <a href={cameraUrl} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-2 text-sm font-medium text-brand-600 hover:underline dark:text-brand-200">
                      <Camera className="size-4" aria-hidden />
                      {tp.construction.camera}
                    </a>
                  ) : null}
                </CardBody>
              </Card>
            </section>
          ) : null}

          {priceHistory.length > 1 ? (
            <section aria-labelledby="h-history">
              <h2 id="h-history" className="mb-3 text-xl font-semibold">
                {tp.history.title}
              </h2>
              <Card>
                <CardBody>
                  <PriceHistoryChart points={priceHistory.map((h) => ({ ...h, label: formatDate(h.at, locale), priceLabel: formatMoney(h.price, locale) }))} />
                </CardBody>
              </Card>
            </section>
          ) : null}
        </div>

        <aside className="flex flex-col gap-4 lg:sticky lg:top-20 lg:self-start" aria-label={tp.sidebar}>
          <Card>
            <CardBody className="flex flex-col gap-3">
              <div>
                <p className="text-3xl font-bold tabular-nums">
                  {formatMoney(item.price, locale)}
                  <span className="text-base font-medium text-muted">{perMonth}</span>
                </p>
                {discounted ? (
                  <p className="mt-1 flex flex-wrap items-center gap-2 text-sm">
                    <span className="text-muted line-through">
                      <span className="sr-only">{t.catalog.card.oldPrice}: </span>
                      {formatMoney(item.originalPrice, locale)}
                    </span>
                    <Badge tone="danger">−{item.discountPercent}%</Badge>
                    {item.discountUntil ? <span className="text-muted">{fmt(tp.price.discountUntil, { date: formatDate(item.discountUntil, locale) })}</span> : null}
                  </p>
                ) : null}
                {item.pricePerM2 !== null && p.dealType === 'sale' ? (
                  <p className="mt-1 text-sm text-muted tabular-nums">
                    {formatMoney(item.pricePerM2, locale)} / {t.common.units.m2}
                  </p>
                ) : null}
              </div>
              {p.installmentMonths ? (
                <p className="flex items-center gap-2 text-sm">
                  <CalendarClock className="size-4 text-accent-600" aria-hidden />
                  {fmt(tp.price.installment, { n: p.installmentMonths, monthly: formatMoney(Math.ceil(item.price / p.installmentMonths), locale) })}
                </p>
              ) : null}
              {p.mortgageAvailable ? (
                <ButtonLink href={`/ipoteka?propertyId=${p.id}`} variant="outline">
                  <Landmark aria-hidden />
                  {tp.price.mortgage}
                </ButtonLink>
              ) : null}
              {auction ? (
                <ButtonLink href={`/auktsion/${auction.id}`} variant="danger">
                  <Gavel aria-hidden />
                  {auction.status === 'live' ? tp.price.auctionLive : tp.price.auctionScheduled}
                </ButtonLink>
              ) : null}
              {canBuy ? <StartDealButton propertyId={p.id} /> : null}
              {isInvestor ? <WatchPropertyButton propertyId={p.id} initiallyWatching={watching} /> : null}
            </CardBody>
          </Card>

          {p.r2oEnabled ? (
            <Card className="border-accent-500">
              <CardHeader title={tp.r2o.title} description={tp.r2o.description} />
              <CardBody className="flex flex-col gap-3">
                <dl className="grid grid-cols-2 gap-3 text-sm">
                  {p.r2oMonthlyPayment ? (
                    <div>
                      <dt className="text-muted">{tp.r2o.monthly}</dt>
                      <dd className="font-semibold">{formatMoney(p.r2oMonthlyPayment, locale)}</dd>
                    </div>
                  ) : null}
                  {p.r2oMinMonths ? (
                    <div>
                      <dt className="text-muted">{tp.r2o.minMonths}</dt>
                      <dd className="font-semibold">
                        {p.r2oMinMonths} {t.common.units.month}
                      </dd>
                    </div>
                  ) : null}
                  {p.r2oPriceLockUntil ? (
                    <div className="col-span-2">
                      <dt className="text-muted">{tp.r2o.priceLock}</dt>
                      <dd className="font-semibold">{formatDate(`${p.r2oPriceLockUntil}T12:00:00+05:00`, locale)}</dd>
                    </div>
                  ) : null}
                </dl>
                {p.r2oBuybackTerms ? (
                  <div className="text-sm">
                    <p className="text-muted">{tp.r2o.buyback}</p>
                    <p className="whitespace-pre-line">{p.r2oBuybackTerms}</p>
                  </div>
                ) : null}
                {viewer?.isOwner || p.status !== 'active' ? null : (
                  <ButtonLink href={`/rent-to-own/ariza?propertyId=${p.id}`} variant="accent">
                    <KeyRound aria-hidden />
                    {tp.r2o.apply}
                  </ButtonLink>
                )}
              </CardBody>
            </Card>
          ) : null}

          <Card>
            <CardHeader title={tp.seller.title} />
            <CardBody className="flex flex-col gap-3">
              <div>
                <p className="font-semibold">{seller.name}</p>
                {seller.organizationName ? (
                  <p className="flex items-center gap-1 text-sm text-muted">
                    {seller.organizationName}
                    {seller.organizationVerified ? (
                      <span className="inline-flex items-center gap-0.5 text-accent-600" title={tp.seller.verified}>
                        <ShieldCheck className="size-4" aria-hidden />
                        <span className="sr-only">{tp.seller.verified}</span>
                      </span>
                    ) : null}
                  </p>
                ) : null}
              </div>
              {seller.phone ? (
                <p className="flex flex-wrap items-center gap-2 text-sm">
                  <Phone className="size-4 text-muted" aria-hidden />
                  {seller.phoneMasked ? (
                    <>
                      <span className="tabular-nums">{seller.phone}</span>
                      <Link href={`/kirish?next=/mulklar/${p.id}`} className="font-medium text-brand-600 hover:underline dark:text-brand-200">
                        {tp.seller.showPhone}
                      </Link>
                    </>
                  ) : (
                    <a href={`tel:${seller.phone}`} className="font-medium tabular-nums hover:underline">
                      {formatPhone(seller.phone)}
                    </a>
                  )}
                </p>
              ) : null}
              {p.status !== 'active' ? null : !viewer ? (
                <ButtonLink href={`/kirish?next=/mulklar/${p.id}`}>{tp.seller.loginToContact}</ButtonLink>
              ) : viewer.isOwner ? (
                <p className="text-sm text-muted">{tp.seller.ownListing}</p>
              ) : (
                <ContactSeller propertyId={p.id} defaultMessage={fmt(tp.contact.defaultMessage, { title: p.title })} />
              )}
            </CardBody>
          </Card>

          {viewer?.isOwner ? (
            <Card>
              <CardHeader title={tp.owner.title} description={tp.owner.realtors} />
              <CardBody>
                <AssignRealtorForm propertyId={p.id} assigned={realtors} />
              </CardBody>
            </Card>
          ) : null}

          {p.status === 'active' && viewer && !viewer.isOwner ? (
            <Card>
              <CardHeader title={tp.booking.title} description={tp.booking.description} />
              <CardBody>
                <BookingForm propertyId={p.id} />
              </CardBody>
            </Card>
          ) : null}
        </aside>
      </div>

      {similar.length > 0 ? (
        <section aria-labelledby="h-similar" className="mt-12">
          <h2 id="h-similar" className="mb-4 text-xl font-semibold">
            {tp.sections.similar}
          </h2>
          <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {similar.map((s) => (
              <li key={s.id} className="flex">
                <PropertyCard item={s} className="w-full" />
              </li>
            ))}
          </ul>
        </section>
      ) : null}
      <CompareTray />
    </div>
  )
}
