'use client'

import { useProgress } from '@react-three/drei'
import { useEffect } from 'react'
import { useI18n } from '@/lib/i18n/client'

/**
 * Download progress overlay, rendered as plain DOM next to the <Canvas>
 * (drei <Html> as a Suspense fallback races React 19 unmounts).
 */
export function ViewerLoader() {
  const { progress } = useProgress()
  const { t } = useI18n()
  const pct = Math.round(progress)
  return (
    <div className="pointer-events-none absolute inset-0 z-10 flex items-center justify-center">
      <div role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct} aria-label={t.property.viewer.loading} className="w-48 rounded-lg bg-surface/95 p-3 text-center text-sm text-fg shadow">
        <p>{t.property.viewer.loading}</p>
        <div className="mt-2 h-2 overflow-hidden rounded-full bg-surface-2">
          <div className="h-full bg-brand-600 transition-[width]" style={{ width: `${pct}%` }} />
        </div>
        <p className="mt-1 tabular-nums">{pct}%</p>
      </div>
    </div>
  )
}

/** Mounted inside <Suspense> after its content: reports that the asset finished loading. */
export function LoadedSignal({ onLoaded }: { onLoaded: () => void }) {
  useEffect(() => onLoaded(), [onLoaded])
  return null
}
