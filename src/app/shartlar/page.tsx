import type { Metadata } from 'next'
import { LegalDocument } from '@/components/static/legal-document'
import { getLocale, getT } from '@/lib/i18n/server'

export async function generateMetadata(): Promise<Metadata> {
  const t = await getT()
  return { title: t.legal.terms.metaTitle, description: t.legal.terms.metaDescription, alternates: { canonical: '/shartlar' } }
}

export default async function TermsPage() {
  const [t, locale] = await Promise.all([getT(), getLocale()])
  return <LegalDocument title={t.legal.terms.title} sections={t.legal.terms.sections} t={t} locale={locale} />
}
