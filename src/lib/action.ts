import 'server-only'
import { z } from 'zod'
import { AuthError } from '@/lib/auth/rbac'

/** Error whose message is safe to show to the user (already localized). */
export class UserError extends Error {}

export type ActionResult<T = undefined> =
  | { ok: true; data: T }
  | { ok: false; error: string; fieldErrors?: Record<string, string> }

export type ActionState<T = undefined> = ActionResult<T> | null

const MESSAGES = {
  UNAUTHENTICATED: 'Avval tizimga kiring',
  FORBIDDEN: "Bu amal uchun ruxsat yo'q",
  INVALID: "Ma'lumotlar noto'g'ri kiritilgan",
  INTERNAL: "Kutilmagan xatolik. Birozdan so'ng qayta urinib ko'ring",
} as const

/** Converts FormData into a plain object; repeated keys become arrays, empty strings become undefined. */
export function formDataToObject(fd: FormData): Record<string, unknown> {
  const out: Record<string, unknown> = {}
  for (const [k, raw] of fd.entries()) {
    if (k.startsWith('$ACTION')) continue
    const v = typeof raw === 'string' ? (raw.trim() === '' ? undefined : raw.trim()) : raw
    if (v === undefined) continue
    const prev = out[k]
    out[k] = prev === undefined ? v : Array.isArray(prev) ? [...prev, v] : [prev, v]
  }
  return out
}

/**
 * Wraps a server action: validates input with zod, maps auth and user errors to a result,
 * logs unexpected errors without leaking them to the client.
 */
export function action<S extends z.ZodType, T = undefined>(
  schema: S,
  handler: (input: z.infer<S>) => Promise<T>,
): (input: FormData | z.input<S>) => Promise<ActionResult<T>> {
  return async (input) => {
    const raw = input instanceof FormData ? formDataToObject(input) : input
    const parsed = schema.safeParse(raw)
    if (!parsed.success) {
      const fieldErrors: Record<string, string> = {}
      for (const issue of parsed.error.issues) {
        const key = issue.path.join('.')
        if (key && !fieldErrors[key]) fieldErrors[key] = issue.message
      }
      return { ok: false, error: MESSAGES.INVALID, fieldErrors }
    }
    try {
      return { ok: true, data: await handler(parsed.data) }
    } catch (err) {
      if (err instanceof UserError) return { ok: false, error: err.message }
      if (err instanceof AuthError) return { ok: false, error: MESSAGES[err.code] }
      // redirect()/notFound() throw control-flow errors that must propagate
      if (err && typeof err === 'object' && 'digest' in err) throw err
      console.error('[action] unexpected error', err)
      return { ok: false, error: MESSAGES.INTERNAL }
    }
  }
}

/** Same as action() but with the (prevState, formData) signature useActionState expects. */
export function formAction<S extends z.ZodType, T = undefined>(
  schema: S,
  handler: (input: z.infer<S>) => Promise<T>,
): (prev: ActionState<T>, fd: FormData) => Promise<ActionResult<T>> {
  const run = action(schema, handler)
  return (_prev, fd) => run(fd)
}
