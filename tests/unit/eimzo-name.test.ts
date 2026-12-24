import { describe, expect, it } from 'vitest'
import { certificateMatchesName } from '@/server/documents/eimzo'

describe('certificateMatchesName', () => {
  const subject = "CN=ALIYEV VALI G'ANIYEVICH,O=,1.2.860.3.16.1.2=31234567890123,C=UZ"
  it('accepts the account holder (case, apostrophes, patronymic ignored)', () => {
    expect(certificateMatchesName(subject, 'Aliyev Vali')).toBe(true)
    expect(certificateMatchesName(subject, "aliyev vali g'aniyevich")).toBe(true)
  })
  it('rejects someone else', () => {
    expect(certificateMatchesName(subject, 'Karimov Vali')).toBe(false)
    expect(certificateMatchesName(subject, 'Aliyev')).toBe(true)
    expect(certificateMatchesName(subject, '')).toBe(false)
  })
  it('does not match words outside the CN', () => {
    expect(certificateMatchesName('CN=KARIMOV ANVAR,O=ALIYEV VALI MCHJ', 'Aliyev Vali')).toBe(false)
  })
})
