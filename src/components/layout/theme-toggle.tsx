'use client'

import { Moon, Sun } from 'lucide-react'
import { useI18n } from '@/lib/i18n/client'

/** Inline in <head> to set the theme class before first paint (no flash). */
export const THEME_SCRIPT = `try{var t=localStorage.getItem('theme');if(t==='dark'||(!t&&matchMedia('(prefers-color-scheme: dark)').matches))document.documentElement.classList.add('dark')}catch(e){}`

export function ThemeToggle() {
  const { t } = useI18n()
  function toggle() {
    const dark = document.documentElement.classList.toggle('dark')
    try {
      localStorage.setItem('theme', dark ? 'dark' : 'light')
    } catch {
      // private mode: theme just won't persist
    }
  }
  return (
    <button type="button" onClick={toggle} className="rounded-lg p-2 text-muted hover:bg-surface-2 hover:text-fg" aria-label={t.common.theme.toggle} title={t.common.theme.toggle}>
      <Sun className="hidden size-5 dark:block" aria-hidden />
      <Moon className="size-5 dark:hidden" aria-hidden />
    </button>
  )
}
