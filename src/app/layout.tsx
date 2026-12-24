import type { Metadata, Viewport } from 'next'
import type { ReactNode } from 'react'
import { SiteFooter } from '@/components/layout/site-footer'
import { SiteHeader } from '@/components/layout/site-header'
import { THEME_SCRIPT } from '@/components/layout/theme-toggle'
import { AssistantWidget } from '@/components/ai/assistant-widget'
import { ServiceWorkerRegister } from '@/components/pwa/sw-register'
import { I18nProvider } from '@/lib/i18n/client'
import { getLocale } from '@/lib/i18n/server'
import './globals.css'

const appUrl = process.env.APP_URL ?? 'http://localhost:3000'

export const metadata: Metadata = {
  metadataBase: new URL(appUrl),
  title: { default: "3D MULK — O'zbekistonning 3D ko'chmas mulk platformasi", template: '%s · 3D MULK' },
  description:
    "Ko'chmas mulkni 3D da ko'ring: sotish, ijara, davlat mulki e-auktsioni, investitsiya va Rent-to-Own. AI narx baholash va o'zbek tilidagi yordamchi.",
  applicationName: '3D MULK',
  manifest: '/manifest.webmanifest',
  icons: { icon: '/icon.svg', apple: '/apple-icon.png' },
  openGraph: { type: 'website', siteName: '3D MULK', locale: 'uz_UZ' },
}

export const viewport: Viewport = {
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#ffffff' },
    { media: '(prefers-color-scheme: dark)', color: '#0b1120' },
  ],
  width: 'device-width',
  initialScale: 1,
}

export default async function RootLayout({ children }: { children: ReactNode }) {
  const locale = await getLocale()
  return (
    <html lang={locale} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
      </head>
      <body className="flex min-h-dvh flex-col">
        <I18nProvider locale={locale}>
          <SiteHeader />
          <main id="main" className="flex-1">
            {children}
          </main>
          <SiteFooter />
          <AssistantWidget />
          <ServiceWorkerRegister />
        </I18nProvider>
      </body>
    </html>
  )
}
