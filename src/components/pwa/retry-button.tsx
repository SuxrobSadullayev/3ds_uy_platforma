'use client'

import { RefreshCw } from 'lucide-react'
import { Button } from '@/components/ui/button'

export function RetryButton({ label }: { label: string }) {
  return (
    <Button onClick={() => window.location.reload()} size="lg">
      <RefreshCw aria-hidden />
      {label}
    </Button>
  )
}
