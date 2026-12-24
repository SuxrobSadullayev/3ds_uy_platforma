'use client'

import dynamic from 'next/dynamic'
import { useI18n } from '@/lib/i18n/client'

function Placeholder() {
  const { t } = useI18n()
  return (
    <div role="status" className="flex h-[60vh] min-h-80 items-center justify-center rounded-card border border-border bg-surface-2 text-sm text-muted">
      {t.property.viewer.loading}
    </div>
  )
}

/** three.js viewers are client-only and code-split so pages without 3D never download them. */
export const ModelViewer = dynamic(() => import('./model-viewer'), { ssr: false, loading: Placeholder })
export const PanoramaViewer = dynamic(() => import('./panorama-viewer'), { ssr: false, loading: Placeholder })
