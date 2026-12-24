import { z } from 'zod'

/** Pure profile rules shared by actions, forms and tests. */

export const KYC_DOCUMENT_TYPES = ['passport', 'id_card'] as const
export type KycDocumentType = (typeof KYC_DOCUMENT_TYPES)[number]

/** Uzbek biometric passport and ID card numbers: two letters + seven digits, e.g. "AA 1234567". */
export const kycDocumentNumber = z
  .string()
  .transform((v) => v.replace(/[\s-]/g, '').toUpperCase())
  .pipe(z.string().regex(/^[A-Z]{2}\d{7}$/, "Hujjat raqami AA1234567 ko'rinishida bo'lsin"))

export function last4(documentNumber: string): string {
  return documentNumber.slice(-4)
}

export const KYC_FILE_MIME = ['image/jpeg', 'image/png', 'application/pdf'] as const
export const KYC_FILE_MAX_BYTES = 10 * 1024 * 1024

/** Short "Browser · OS" label for a session's User-Agent (display only). */
export function describeUserAgent(ua: string | null): { browser: string; os: string } {
  if (!ua) return { browser: '—', os: '—' }
  const browser = /Edg\//.test(ua)
    ? 'Edge'
    : /OPR\/|Opera/.test(ua)
      ? 'Opera'
      : /YaBrowser\//.test(ua)
        ? 'Yandex'
        : /Firefox\//.test(ua)
          ? 'Firefox'
          : /Chrome\//.test(ua)
            ? 'Chrome'
            : /Safari\//.test(ua)
              ? 'Safari'
              : '—'
  const os = /Android/.test(ua)
    ? 'Android'
    : /iPhone|iPad|iPod/.test(ua)
      ? 'iOS'
      : /Windows/.test(ua)
        ? 'Windows'
        : /Mac OS X|Macintosh/.test(ua)
          ? 'macOS'
          : /Linux/.test(ua)
            ? 'Linux'
            : '—'
  return { browser, os }
}
