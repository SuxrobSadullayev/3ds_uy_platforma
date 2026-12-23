'use client'

export default function GlobalError({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <html lang="uz">
      <body style={{ fontFamily: 'system-ui', padding: '4rem', textAlign: 'center' }}>
        <h1>Xatolik yuz berdi</h1>
        <p>Sahifani yangilab ko&apos;ring.</p>
        <button type="button" onClick={reset}>Qayta urinish</button>
      </body>
    </html>
  )
}
