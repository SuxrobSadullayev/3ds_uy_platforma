'use server'

import { formAction, UserError } from '@/lib/action'
import { clientInfo } from '@/lib/auth/session'
import type { AvmResult } from '@/lib/avm/model'
import { rateLimit } from '@/lib/rate-limit'
import { valuationSchema } from '@/lib/avm/validation'
import { comparableCards, estimate, type ComparableCard } from './service'

export type ValuationResult = { result: AvmResult; comparables: ComparableCard[] }

/** Public valuation form. Rate-limited per IP (30 per hour). */
export const estimatePrice = formAction(valuationSchema, async (input): Promise<ValuationResult> => {
  const { ip } = await clientInfo()
  if (!(await rateLimit(`avm:${ip ?? 'unknown'}`, 30, 3600))) {
    throw new UserError("So'rovlar soni oshib ketdi. Birozdan so'ng qayta urinib ko'ring")
  }
  const result = await estimate(input)
  return { result, comparables: result.ok ? await comparableCards(result.comparables) : [] }
})
