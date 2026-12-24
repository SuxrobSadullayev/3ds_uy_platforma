'use client'

import { Maximize, Minimize, RotateCcw, ZoomIn, ZoomOut } from 'lucide-react'
import type { ReactNode } from 'react'
import { useI18n } from '@/lib/i18n/client'

function ToolButton({ label, onClick, children }: { label: string; onClick: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      title={label}
      className="flex size-10 items-center justify-center rounded-lg bg-surface/90 text-fg shadow backdrop-blur hover:bg-surface [&_svg]:size-5"
    >
      {children}
    </button>
  )
}

/** Shared overlay controls for the 3D and 360° viewers. */
export function ViewerToolbar({
  onZoomIn,
  onZoomOut,
  onReset,
  fullscreen,
}: {
  onZoomIn: () => void
  onZoomOut: () => void
  onReset: () => void
  fullscreen: { supported: boolean; active: boolean; toggle: () => void }
}) {
  const { t } = useI18n()
  const v = t.property.viewer
  return (
    <div className="absolute right-3 top-3 z-10 flex flex-col gap-2">
      <ToolButton label={v.zoomIn} onClick={onZoomIn}>
        <ZoomIn aria-hidden />
      </ToolButton>
      <ToolButton label={v.zoomOut} onClick={onZoomOut}>
        <ZoomOut aria-hidden />
      </ToolButton>
      <ToolButton label={v.reset} onClick={onReset}>
        <RotateCcw aria-hidden />
      </ToolButton>
      {fullscreen.supported ? (
        <ToolButton label={fullscreen.active ? v.exitFullscreen : v.fullscreen} onClick={fullscreen.toggle}>
          {fullscreen.active ? <Minimize aria-hidden /> : <Maximize aria-hidden />}
        </ToolButton>
      ) : null}
    </div>
  )
}
