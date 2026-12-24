import type { Metadata } from 'next'
import { LegalDocument } from '@/components/static/legal-document'
import { getLocale, getT } from '@/lib/i18n/server'

export async function generateMetadata(): Promise<Metadata> {
  const t = await getT()
  return { title: t.legal.privacy.metaTitle, description: t.legal.privacy.metaDescription, alternates: { canonical: '/maxfiylik' } }
}

export default async function PrivacyPage() {
  const [t, locale] = await Promise.all([getT(), getLocale()])
  return <LegalDocument title={t.legal.privacy.title} sections={t.legal.privacy.sections} t={t} locale={locale} />
}
