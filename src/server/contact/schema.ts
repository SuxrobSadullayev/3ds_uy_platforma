import { z } from 'zod'
import { email, uzPhone } from '@/lib/validation/common'

// strip control characters except tab/newline so the text is safe in emails and logs
const clean = (s: string) => s.replace(/[\u0000-\u0008\u000b-\u001f\u007f]/g, '').trim()

/** Contact form input. `website` is a honeypot: humans never see or fill it. */
export const contactSchema = z.object({
  name: z.string().transform(clean).pipe(z.string().min(2, 'Ismingizni kiriting').max(100, 'Ism juda uzun')),
  contact: z
    .string()
    .trim()
    .max(254)
    .transform((v, ctx) => {
      const asEmail = email.safeParse(v)
      if (asEmail.success) return asEmail.data
      const asPhone = /^[+\d\s()-]+$/.test(v) ? uzPhone.safeParse(v) : null
      if (asPhone?.success) return asPhone.data
      ctx.addIssue({ code: 'custom', message: "Telefon raqam yoki email noto'g'ri" })
      return z.NEVER
    }),
  message: z
    .string()
    .transform(clean)
    .pipe(z.string().min(10, "Xabar kamida 10 ta belgidan iborat bo'lsin").max(2000, 'Xabar 2000 belgidan oshmasin')),
  website: z.string().max(500).optional(),
})

export type ContactInput = z.infer<typeof contactSchema>
