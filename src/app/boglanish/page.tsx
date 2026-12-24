import { Clock, Mail, MapPin, Phone } from 'lucide-react'
import type { Metadata } from 'next'
import { ContactForm } from '@/components/static/contact-form'
import { CONTACT } from '@/components/static/contact-info'
import { Card, CardBody, CardHeader } from '@/components/ui/card'
import { formatPhone } from '@/lib/format'
import { getT } from '@/lib/i18n/server'

export async function generateMetadata(): Promise<Metadata> {
  const t = await getT()
  return { title: t.legal.contact.metaTitle, description: t.legal.contact.metaDescription, alternates: { canonical: '/boglanish' } }
}

export default async function ContactPage() {
  const t = await getT()
  const c = t.legal.contact
  const rows = [
    { icon: Phone, label: c.phone, value: <a href={`tel:${CONTACT.phone}`} className="hover:underline">{formatPhone(CONTACT.phone)}</a> },
    { icon: Mail, label: c.email, value: <a href={`mailto:${CONTACT.email}`} className="hover:underline">{CONTACT.email}</a> },
    { icon: MapPin, label: c.address, value: c.addressValue },
    { icon: Clock, label: c.hours, value: t.common.footer.workingHours },
  ]
  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:py-14">
      <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">{c.title}</h1>
      <p className="mt-2 max-w-2xl text-muted">{c.lead}</p>
      <div className="mt-8 grid gap-6 lg:grid-cols-[1fr_1.6fr]">
        <Card className="h-fit">
          <CardHeader title={c.infoTitle} />
          <CardBody>
            <dl className="space-y-4">
              {rows.map(({ icon: Icon, label, value }) => (
                <div key={label} className="flex gap-3">
                  <Icon className="mt-0.5 size-5 shrink-0 text-brand-600 dark:text-brand-200" aria-hidden />
                  <div>
                    <dt className="text-sm text-muted">{label}</dt>
                    <dd className="font-medium">{value}</dd>
                  </div>
                </div>
              ))}
            </dl>
          </CardBody>
        </Card>
        <Card>
          <CardHeader title={c.form.title} />
          <CardBody className="relative">
            <ContactForm />
          </CardBody>
        </Card>
      </div>
    </div>
  )
}
