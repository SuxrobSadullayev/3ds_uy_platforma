import { Info } from 'lucide-react'
import { fmt, formatDate, type Locale } from '@/lib/format'
import type { Dictionary } from '@/lib/i18n/dictionaries'
import type { LegalSection } from '@/lib/i18n/messages/uz/legal'

/** Effective date of the current terms / privacy texts; bump when their content changes. */
export const LEGAL_UPDATED_AT = '2026-12-24'

export function LegalDocument({ title, sections, t, locale }: { title: string; sections: LegalSection[]; t: Dictionary; locale: Locale }) {
  return (
    <article className="mx-auto max-w-3xl px-4 py-10 sm:py-14">
      <h1 className="text-3xl font-bold tracking-tight">{title}</h1>
      <p className="mt-2 text-sm text-muted">{fmt(t.legal.updated, { date: formatDate(LEGAL_UPDATED_AT, locale) })}</p>
      <p role="note" className="mt-6 flex gap-2 rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900 dark:border-amber-900 dark:bg-amber-950 dark:text-amber-100">
        <Info className="mt-0.5 size-4 shrink-0" aria-hidden />
        {t.legal.notice}
      </p>
      <nav aria-labelledby="legal-toc" className="mt-8 rounded-card border border-border bg-surface p-5">
        <h2 id="legal-toc" className="text-sm font-semibold uppercase tracking-wide text-muted">
          {t.legal.toc}
        </h2>
        <ol className="mt-3 list-decimal space-y-1 pl-5 text-sm">
          {sections.map((s, i) => (
            <li key={s.title}>
              <a href={`#bolim-${i + 1}`} className="text-brand-600 hover:underline dark:text-brand-200">
                {s.title}
              </a>
            </li>
          ))}
        </ol>
      </nav>
      <div className="mt-10 space-y-10">
        {sections.map((s, i) => (
          <section key={s.title} id={`bolim-${i + 1}`} aria-labelledby={`bolim-${i + 1}-title`} className="scroll-mt-24">
            <h2 id={`bolim-${i + 1}-title`} className="text-xl font-semibold">
              {i + 1}. {s.title}
            </h2>
            <div className="mt-3 space-y-3 leading-relaxed text-fg/90">
              {s.paragraphs.map((p, k) => (
                <p key={k}>{p}</p>
              ))}
              {s.list ? (
                <ul className="list-disc space-y-1.5 pl-6">
                  {s.list.map((item, k) => (
                    <li key={k}>{item}</li>
                  ))}
                </ul>
              ) : null}
            </div>
          </section>
        ))}
      </div>
    </article>
  )
}
