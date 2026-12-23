import { cva, type VariantProps } from 'class-variance-authority'
import type { ComponentProps } from 'react'
import { cn } from '@/lib/cn'

const badge = cva('inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-medium', {
  variants: {
    tone: {
      neutral: 'bg-surface-2 text-fg',
      brand: 'bg-brand-100 text-brand-700 dark:bg-brand-900 dark:text-brand-100',
      success: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-200',
      warning: 'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-200',
      danger: 'bg-red-100 text-red-800 dark:bg-red-950 dark:text-red-200',
    },
  },
  defaultVariants: { tone: 'neutral' },
})

export function Badge({ className, tone, ...props }: ComponentProps<'span'> & VariantProps<typeof badge>) {
  return <span className={cn(badge({ tone }), className)} {...props} />
}
