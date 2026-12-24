/** Pure chat rules shared by the action, the client form and tests. */

export const CHAT_BODY_MAX = 4000
export const CHAT_ATTACHMENT_MAX_BYTES = 10 * 1024 * 1024
export const CHAT_ATTACHMENT_MIME = ['image/jpeg', 'image/png', 'image/webp', 'application/pdf'] as const

const EXT: Record<string, string> = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp', 'application/pdf': 'pdf' }

/**
 * Display name for an uploaded file: no path parts or control/markup characters, at most 120 chars,
 * extension forced to match the verified MIME type. Never used as a storage path.
 */
export function safeFileName(name: string, mime: string): string {
  const ext = EXT[mime] ?? 'bin'
  const base = (name.split(/[\\/]/).pop() ?? '')
    .replace(/\.[^.]*$/, '')
    .replace(/[\u0000-\u001f\u007f<>:"|?*]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 100)
  return `${base || 'fayl'}.${ext}`
}
