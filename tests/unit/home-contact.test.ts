import { describe, expect, it } from 'vitest'
import { contactSchema } from '@/server/contact/schema'

describe('contact form schema', () => {
  it('accepts an email and normalizes it', () => {
    const r = contactSchema.parse({ name: ' Aziz ', contact: ' Aziz@Example.UZ ', message: 'Salom, hamkorlik bo‘yicha savol bor' })
    expect(r.name).toBe('Aziz')
    expect(r.contact).toBe('aziz@example.uz')
  })

  it('accepts an Uzbek phone in loose formats', () => {
    expect(contactSchema.parse({ name: 'Nodira', contact: '90 123-45-67', message: 'Kvartira haqida savol' }).contact).toBe('+998901234567')
    expect(contactSchema.parse({ name: 'Nodira', contact: '+998 (90) 123 45 67', message: 'Kvartira haqida savol' }).contact).toBe('+998901234567')
  })

  it('rejects garbage contacts, short and oversized messages', () => {
    expect(contactSchema.safeParse({ name: 'A b', contact: 'not-a-contact', message: 'Kvartira haqida savol' }).success).toBe(false)
    expect(contactSchema.safeParse({ name: 'A b', contact: '12345', message: 'Kvartira haqida savol' }).success).toBe(false)
    expect(contactSchema.safeParse({ name: 'A b', contact: 'a@b.uz', message: 'qisqa' }).success).toBe(false)
    expect(contactSchema.safeParse({ name: 'A b', contact: 'a@b.uz', message: 'x'.repeat(2001) }).success).toBe(false)
    expect(contactSchema.safeParse({ name: 'A', contact: 'a@b.uz', message: 'Kvartira haqida savol' }).success).toBe(false)
  })

  it('strips control characters but keeps newlines', () => {
    const r = contactSchema.parse({ name: 'Ali\u0007', contact: 'a@b.uz', message: 'Birinchi qator\nikkinchi\u0000 qator' })
    expect(r.name).toBe('Ali')
    expect(r.message).toBe('Birinchi qator\nikkinchi qator')
  })

  it('passes the honeypot through for the action to check', () => {
    expect(contactSchema.parse({ name: 'Bot', contact: 'a@b.uz', message: 'Spam spam spam', website: 'http://x' }).website).toBe('http://x')
  })
})
