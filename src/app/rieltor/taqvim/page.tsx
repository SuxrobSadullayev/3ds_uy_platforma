import { ChevronLeft, ChevronRight } from 'lucide-react'
import Link from 'next/link'
import { Badge } from '@/components/ui/badge'
import { ButtonLink } from '@/components/ui/button'
import { Card, CardBody, EmptyState, PageHeader } from '@/components/ui/card'
import { requirePageUser } from '@/lib/auth/rbac'
import { cn } from '@/lib/cn'
import { fmt, formatDate } from '@/lib/format'
import { getLocale, getT } from '@/lib/i18n/server'
import { calendarRange, tashkentDateKey, type CalendarView } from '@/lib/realtor/calendar'
import { calendarItems } from '@/server/realtor/queries'

export const metadata = { title: 'Taqvim' }

const WEEKDAY_LOCALE = { uz: 'uz-Latn-UZ', ru: 'ru-RU', en: 'en-US' } as const

export default async function CalendarPage({ searchParams }: { searchParams: Promise<{ view?: string; date?: string }> }) {
  const user = await requirePageUser('realtor')
  const sp = await searchParams
  const view: CalendarView = sp.view === 'month' ? 'month' : 'week'
  const today = tashkentDateKey(new Date())
  const range = calendarRange(view, sp.date, today)
  const [t, locale, items] = await Promise.all([getT(), getLocale(), calendarItems(user.id, range.start, range.end)])
  const c = t.realtor.calendar
  const byDay = new Map<string, typeof items>()
  for (const item of items) {
    const key = tashkentDateKey(item.at)
    byDay.set(key, [...(byDay.get(key) ?? []), item])
  }
  // Month view lists only days that have events; week view shows every day.
  const days = view === 'week' ? range.days : range.days.filter((d) => byDay.has(d))
  const dayLabel = new Intl.DateTimeFormat(WEEKDAY_LOCALE[locale], { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' })
  const timeLabel = new Intl.DateTimeFormat('ru-RU', { hour: '2-digit', minute: '2-digit', hour12: false, timeZone: 'Asia/Tashkent' })
  const href = (v: CalendarView, d: string) => `/rieltor/taqvim?view=${v}&date=${d}`
  const lastDay = range.days[range.days.length - 1] ?? range.first
  return (
    <>
      <PageHeader title={c.title} description={c.subtitle} />
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex rounded-lg border border-border p-0.5" role="group" aria-label={c.title}>
          {(['week', 'month'] as const).map((v) => (
            <Link
              key={v}
              href={href(v, range.first)}
              aria-current={v === view ? 'page' : undefined}
              className={cn('rounded-md px-3 py-1.5 text-sm font-medium text-muted hover:text-fg', v === view && 'bg-surface-2 text-fg')}
            >
              {c[v]}
            </Link>
          ))}
        </div>
        <div className="flex items-center gap-1">
          <ButtonLink href={href(view, range.prev)} variant="ghost" size="icon" aria-label={c.prev}>
            <ChevronLeft aria-hidden />
          </ButtonLink>
          <ButtonLink href={href(view, today)} variant="outline" size="sm">
            {c.today}
          </ButtonLink>
          <ButtonLink href={href(view, range.next)} variant="ghost" size="icon" aria-label={c.next}>
            <ChevronRight aria-hidden />
          </ButtonLink>
        </div>
      </div>
      <h2 className="mb-3 font-semibold" aria-live="polite">
        {fmt(c.range, { from: formatDate(`${range.first}T12:00:00Z`, locale), to: formatDate(`${lastDay}T12:00:00Z`, locale) })}
      </h2>
      {days.length === 0 ? (
        <EmptyState title={c.empty} />
      ) : (
        <ol className="flex flex-col gap-3">
          {days.map((day) => {
            const list = byDay.get(day) ?? []
            return (
              <li key={day}>
                <Card className={cn(day === today && 'border-brand-500')}>
                  <CardBody className="flex flex-col gap-3 py-4 sm:flex-row">
                    <h3 className="w-48 shrink-0 text-sm font-semibold capitalize">
                      <time dateTime={day}>{dayLabel.format(new Date(`${day}T12:00:00Z`))}</time>
                      {day === today ? <span className="ml-2 text-xs font-normal text-brand-600 dark:text-brand-200">{c.today}</span> : null}
                    </h3>
                    {list.length === 0 ? (
                      <p className="text-sm text-muted">{c.noEvents}</p>
                    ) : (
                      <ul className="flex flex-1 flex-col gap-2">
                        {list.map((item) => (
                          <li key={`${item.source}-${item.id}`} className="flex flex-wrap items-start gap-x-3 gap-y-1 text-sm">
                            <time dateTime={item.at.toISOString()} className="w-12 shrink-0 font-medium tabular-nums">
                              {timeLabel.format(item.at)}
                            </time>
                            <Badge tone={item.source === 'appointment' ? 'warning' : 'brand'}>{t.realtor.kinds[item.kind]}</Badge>
                            <div className={cn('min-w-0 flex-1', item.done && 'text-muted line-through')}>
                              <Link href={item.href} className="font-medium hover:underline">
                                {item.title}
                              </Link>
                              {item.note ? <p className="line-clamp-2 text-muted">{item.note}</p> : null}
                            </div>
                          </li>
                        ))}
                      </ul>
                    )}
                  </CardBody>
                </Card>
              </li>
            )
          })}
        </ol>
      )}
    </>
  )
}
