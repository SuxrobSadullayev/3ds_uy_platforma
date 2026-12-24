import type { MetadataRoute } from 'next'

const appUrl = (process.env.APP_URL ?? 'http://localhost:3000').replace(/\/$/, '')

// Role cabinets, personal pages, payments and APIs are private and never indexed.
const PRIVATE = [
  '/api/',
  '/admin',
  '/kompaniya',
  '/xaridor',
  '/investor',
  '/rieltor',
  '/bank',
  '/davlat-operator',
  '/profil',
  '/bildirishnomalar',
  '/xabarlar',
  '/bitimlar',
  '/sevimlilar',
  '/solishtirish',
  '/tolov',
  '/kirish',
  '/royxatdan-otish',
  '/offline',
]

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [{ userAgent: '*', allow: '/', disallow: PRIVATE }],
    sitemap: `${appUrl}/sitemap.xml`,
    host: appUrl,
  }
}
