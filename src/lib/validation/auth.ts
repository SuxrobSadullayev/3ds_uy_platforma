import { z } from 'zod'
import { SELF_SERVICE_ROLES } from '@/lib/auth/roles'
import { email, password, tin, uzPhone } from './common'

export const registerSchema = z
  .object({
    fullName: z.string().trim().min(3, "Ism-familiyani to'liq kiriting").max(120),
    email,
    phone: uzPhone,
    password,
    role: z.enum(SELF_SERVICE_ROLES),
    organizationName: z.string().trim().max(200).optional(),
    organizationTin: tin.optional(),
    referralCode: z.string().trim().toUpperCase().regex(/^[A-Z0-9]{6,12}$/).optional(),
    acceptTerms: z.literal('on', { error: 'Foydalanish shartlariga rozilik bering' }),
  })
  .superRefine((v, ctx) => {
    if (v.role === 'company' || v.role === 'bank') {
      if (!v.organizationName) ctx.addIssue({ code: 'custom', path: ['organizationName'], message: 'Tashkilot nomini kiriting' })
      if (!v.organizationTin) ctx.addIssue({ code: 'custom', path: ['organizationTin'], message: 'STIR ni kiriting' })
    }
  })

export const loginSchema = z.object({
  email,
  password: z.string().min(1, 'Parolni kiriting').max(128),
  next: z.string().optional(),
})

export const totpSchema = z.object({ code: z.string().trim().regex(/^\d{6}$/, '6 xonali kodni kiriting') })
