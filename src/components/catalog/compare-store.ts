'use client'

import { useCallback, useMemo, useSyncExternalStore } from 'react'
import { COMPARE_MAX, parseCompareIds } from '@/lib/catalog/pricing'

const KEY = 'mulk:compare'
const EVENT = 'mulk:compare-change'

function read(): string {
  try {
    return localStorage.getItem(KEY) ?? ''
  } catch {
    return ''
  }
}

function subscribe(cb: () => void): () => void {
  const onStorage = (e: StorageEvent) => e.key === KEY && cb()
  window.addEventListener('storage', onStorage)
  window.addEventListener(EVENT, cb)
  return () => {
    window.removeEventListener('storage', onStorage)
    window.removeEventListener(EVENT, cb)
  }
}

function write(ids: string[]): void {
  try {
    localStorage.setItem(KEY, ids.join(','))
  } catch {
    // storage unavailable (private mode): compare simply won't persist
  }
  window.dispatchEvent(new Event(EVENT))
}

/** Compare list (max 3 property ids) kept in localStorage and shared across tabs. */
export function useCompare() {
  const raw = useSyncExternalStore(subscribe, read, () => '')
  const ids = useMemo(() => parseCompareIds(raw), [raw])
  const toggle = useCallback(
    (id: string): boolean => {
      if (ids.includes(id)) {
        write(ids.filter((x) => x !== id))
        return true
      }
      if (ids.length >= COMPARE_MAX) return false
      write([...ids, id])
      return true
    },
    [ids],
  )
  const clear = useCallback(() => write([]), [])
  return { ids, toggle, clear, full: ids.length >= COMPARE_MAX }
}
