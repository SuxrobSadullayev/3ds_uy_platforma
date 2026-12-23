import { z } from 'zod'

/** Uzbek mobile number, normalized to +998XXXXXXXXX */
export const uzPhone = z
  .string()
  .transform((v) => v.replace(/[\s()-]/g, ''))
  .transform((v) => (v.startsWith('+') ? v : v.startsWith('998') ? `+${v}` : `+998${v}`))
  .pipe(z.string().regex(/^\+998\d{9}$/, "Telefon raqam +998 XX XXX XX XX ko'rinishida bo'lsin"))

export const email = z
  .string()
  .trim()
  .toLowerCase()
  .email("Email noto'g'ri")
  .max(254)

export const password = z
  .string()
  .min(10, "Parol kamida 10 ta belgidan iborat bo'lsin")
  .max(128)
  .regex(/[a-zA-Z]/, "Parolda kamida bitta harf bo'lsin")
  .regex(/\d/, "Parolda kamida bitta raqam bo'lsin")

export const uuid = z.string().uuid()

/** Whole so'm amount coming from a form field ("1 250 000" accepted). */
export const moneyInput = z.preprocess(
  (v) => (typeof v === 'string' ? Number(v.replace(/[\s,]/g, '')) : v),
  z.number().int("Butun son kiriting").min(0).max(1e13),
)

export const intInput = (min: number, max: number) =>
  z.preprocess((v) => (typeof v === 'string' ? Number(v) : v), z.number().int().min(min).max(max))

export const numInput = (min: number, max: number) =>
  z.preprocess((v) => (typeof v === 'string' ? Number(v.replace(',', '.')) : v), z.number().min(min).max(max))

/** HTML checkbox: "on" when checked, absent otherwise */
export const checkbox = z.preprocess((v) => v === 'on' || v === 'true' || v === true, z.boolean())

/** 9-digit Uzbek taxpayer id (STIR) */
export const tin = z.string().regex(/^\d{9}$/, "STIR 9 ta raqamdan iborat bo'lsin")

export const REGIONS = [
  'Toshkent shahri',
  'Toshkent viloyati',
  'Andijon',
  "Farg'ona",
  'Namangan',
  'Samarqand',
  'Buxoro',
  'Xorazm',
  'Navoiy',
  'Qashqadaryo',
  'Surxondaryo',
  'Jizzax',
  'Sirdaryo',
  "Qoraqalpog'iston Respublikasi",
] as const

export const region = z.enum(REGIONS)
