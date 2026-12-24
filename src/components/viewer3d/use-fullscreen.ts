'use client'

import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react'

const noopSubscribe = () => () => {}

/** Fullscreen API for one element. `supported` is false on iOS Safari (no element fullscreen). */
export function useFullscreen<T extends HTMLElement>() {
  const ref = useRef<T>(null)
  const [active, setActive] = useState(false)
  const supported = useSyncExternalStore(noopSubscribe, () => Boolean(document.fullscreenEnabled), () => false)
  useEffect(() => {
    const onChange = () => setActive(document.fullscreenElement !== null && document.fullscreenElement === ref.current)
    document.addEventListener('fullscreenchange', onChange)
    return () => document.removeEventListener('fullscreenchange', onChange)
  }, [])
  const toggle = useCallback(() => {
    if (document.fullscreenElement) void document.exitFullscreen().catch(() => undefined)
    else void ref.current?.requestFullscreen().catch(() => undefined)
  }, [])
  return { ref, active, supported, toggle }
}
