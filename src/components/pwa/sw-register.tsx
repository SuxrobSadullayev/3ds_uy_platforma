'use client'

import { useEffect } from 'react'

/** Registers /sw.js (offline mode, TZ 7.3) in production builds only. Mount once in the root layout. */
export function ServiceWorkerRegister() {
  useEffect(() => {
    if (process.env.NODE_ENV !== 'production' || !('serviceWorker' in navigator)) return
    const register = () => {
      navigator.serviceWorker.register('/sw.js', { scope: '/' }).catch((err: unknown) => console.error('[sw] registration failed', err))
    }
    if (document.readyState === 'complete') register()
    else window.addEventListener('load', register, { once: true })
    return () => window.removeEventListener('load', register)
  }, [])
  return null
}
