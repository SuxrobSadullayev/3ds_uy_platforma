'use server'

import { and, eq } from 'drizzle-orm'
import { formAction, UserError } from '@/lib/action'
import { clientInfo } from '@/lib/auth/session'
import { getDb, schema } from '@/lib/db'
import { rateLimit } from '@/lib/rate-limit'
import { notify } from '@/lib/services/notify'
import { contactSchema } from './schema'

/** Public contact form: forwards the message to every active super admin (in-app + email). Nothing else is stored. */
export const sendContactMessage = formAction(contactSchema, async (input) => {
  const { ip } = await clientInfo()
  if (!(await rateLimit(`contact:${ip ?? 'unknown'}`, 5, 3600))) {
    throw new UserError("Juda ko'p murojaat yuborildi. Bir soatdan so'ng qayta urinib ko'ring")
  }
  // honeypot filled → a bot; answer like a success so it learns nothing
  if (input.website) return

  const admins = await getDb()
    .select({ id: schema.users.id })
    .from(schema.users)
    .where(and(eq(schema.users.role, 'super_admin'), eq(schema.users.status, 'active')))
  if (admins.length === 0) {
    console.error('[contact] no active super_admin to receive contact messages')
    throw new UserError("Murojaatni hozir qabul qilib bo'lmadi. Iltimos, telefon yoki email orqali bog'laning")
  }
  await notify(
    admins.map((a) => a.id),
    {
      kind: 'contact',
      title: "Yangi murojaat (Bog'lanish sahifasi)",
      body: `Ism: ${input.name}\nAloqa: ${input.contact}\n\n${input.message}`,
      channels: ['email'],
    },
  )
})
