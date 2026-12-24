'use client'

import { AlertTriangle } from 'lucide-react'
import { Component, type ReactNode } from 'react'

/**
 * Catches WebGL / loader failures so a broken model never takes down the property page.
 * Without `message` it renders nothing on failure (used inside a <Canvas>, reporting through onError).
 */
export class ViewerErrorBoundary extends Component<{ message?: string; onError?: () => void; children: ReactNode }, { failed: boolean }> {
  override state = { failed: false }

  static getDerivedStateFromError(): { failed: boolean } {
    return { failed: true }
  }

  override componentDidCatch(error: unknown): void {
    console.error('[viewer3d] render failed', error)
    this.props.onError?.()
  }

  override render(): ReactNode {
    if (!this.state.failed) return this.props.children
    if (!this.props.message) return null
    return <ViewerError message={this.props.message} />
  }
}

export function ViewerError({ message }: { message: string }) {
  return (
    <div role="alert" className="absolute inset-0 z-20 flex flex-col items-center justify-center gap-2 bg-surface-2 p-6 text-center text-sm text-muted">
      <AlertTriangle className="size-8 text-warning" aria-hidden />
      {message}
    </div>
  )
}
