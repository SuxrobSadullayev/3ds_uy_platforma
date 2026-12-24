import type { ReactNode } from 'react'

export default function PaymentLayout({ children }: { children: ReactNode }) {
  return <div className="mx-auto w-full max-w-xl px-4 py-10">{children}</div>
}
