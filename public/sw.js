/* 3D MULK service worker (TZ 7.3 — offline mode).
 *
 * - Navigations: network-first; offline → cached copy of a visited property page, else the /offline page.
 * - /_next/static, /_next/image and /images: cache-first (immutable, hashed or public assets).
 * - Visited property pages (/mulklar/<uuid>) are kept so saved properties open without internet.
 * - Bump VERSION to drop every old cache on the next activation.
 */
const VERSION = 'v1'
const PREFIX = 'mulk-'
const STATIC_CACHE = `${PREFIX}static-${VERSION}`
const PROPERTY_CACHE = `${PREFIX}property-${VERSION}`
const OFFLINE_CACHE = `${PREFIX}offline-${VERSION}`
const OFFLINE_URL = '/offline'
const MAX_STATIC_ENTRIES = 300
const MAX_PROPERTY_PAGES = 60
const PROPERTY_PATH = /^\/mulklar\/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\/?$/i

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(OFFLINE_CACHE)
      .then((cache) => cache.add(new Request(OFFLINE_URL, { cache: 'reload' })))
      .then(() => self.skipWaiting()),
  )
})

self.addEventListener('activate', (event) => {
  const keep = new Set([STATIC_CACHE, PROPERTY_CACHE, OFFLINE_CACHE])
  event.waitUntil(
    (async () => {
      const names = await caches.keys()
      await Promise.all(names.filter((n) => n.startsWith(PREFIX) && !keep.has(n)).map((n) => caches.delete(n)))
      if (self.registration.navigationPreload) await self.registration.navigationPreload.enable()
      await self.clients.claim()
    })(),
  )
})

/** Keeps a cache to at most `max` entries, dropping the oldest insertions first. */
async function trim(cacheName, max) {
  const cache = await caches.open(cacheName)
  const keys = await cache.keys()
  for (let i = 0; i < keys.length - max; i++) await cache.delete(keys[i])
}

const cacheable = (res) => res && res.ok && res.type === 'basic' && !res.redirected

async function putProperty(url, res) {
  const cache = await caches.open(PROPERTY_CACHE)
  await cache.delete(url) // re-insert so the entry moves to the "newest" end for trimming
  await cache.put(url, res)
  await trim(PROPERTY_CACHE, MAX_PROPERTY_PAGES)
}

async function handleNavigation(event, url) {
  const isProperty = PROPERTY_PATH.test(url.pathname)
  try {
    const res = (await event.preloadResponse) || (await fetch(event.request))
    if (isProperty && cacheable(res)) event.waitUntil(putProperty(url.pathname, res.clone()))
    return res
  } catch {
    if (isProperty) {
      const cached = await caches.match(url.pathname, { cacheName: PROPERTY_CACHE })
      if (cached) return cached
    }
    const offline = await caches.match(OFFLINE_URL, { cacheName: OFFLINE_CACHE })
    return offline || new Response('Offline', { status: 503, headers: { 'Content-Type': 'text/plain; charset=utf-8' } })
  }
}

async function handleStatic(request) {
  const cache = await caches.open(STATIC_CACHE)
  const hit = await cache.match(request)
  if (hit) return hit
  const res = await fetch(request)
  if (cacheable(res)) {
    await cache.put(request, res.clone())
    trim(STATIC_CACHE, MAX_STATIC_ENTRIES).catch(() => {})
  }
  return res
}

/** In-app (client-side) navigation only fetches the RSC payload; fetch the full HTML once so the page works offline. */
async function rememberPropertyPage(pathname) {
  const cache = await caches.open(PROPERTY_CACHE)
  if (await cache.match(pathname)) return
  const res = await fetch(pathname, { credentials: 'same-origin', headers: { Accept: 'text/html' } })
  if (cacheable(res) && (res.headers.get('Content-Type') || '').includes('text/html')) await putProperty(pathname, res)
}

self.addEventListener('fetch', (event) => {
  const { request } = event
  if (request.method !== 'GET') return
  const url = new URL(request.url)
  if (url.origin !== self.location.origin || url.pathname.startsWith('/api/')) return

  if (request.mode === 'navigate') {
    event.respondWith(handleNavigation(event, url))
    return
  }
  if (url.pathname.startsWith('/_next/static/') || url.pathname.startsWith('/_next/image') || url.pathname.startsWith('/images/')) {
    event.respondWith(handleStatic(request))
    return
  }
  if (request.headers.get('RSC') === '1' && PROPERTY_PATH.test(url.pathname)) {
    event.waitUntil(rememberPropertyPage(url.pathname).catch(() => {}))
  }
})
