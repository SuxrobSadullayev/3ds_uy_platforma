'use server'

import { eq } from 'drizzle-orm'
import { redirect } from 'next/navigation'
import { z } from 'zod'
import { action, UserError } from '@/lib/action'
import { audit } from '@/lib/audit'
import { requireUser } from '@/lib/auth/rbac'
import { safeNext } from '@/lib/auth/roles'
import { getDb, schema } from '@/lib/db'
import { markPaymentFailed, markPaymentPaid, testPaymentsEnabled } from '@/lib/services/payments'
import { uuid } from '@/lib/validation/common'

const input = z.object({ paymentId: uuid, decision: z.enum(['pay', 'cancel']), returnPath: z.string().max(500).optional() })

/** Test gateway (non-production only): the owner of a pending `manual` payment marks it paid or failed. */
export const decideTestPayment = action(input, async ({ paymentId, decision, returnPath }) => {
  const user = await requireUser()
  if (!testPaymentsEnabled()) throw new UserError("Test to'lovlari o'chirilgan")
  const [p] = await getDb().select().from(schema.payments).where(eq(schema.payments.id, paymentId)).limit(1)
  if (!p || p.userId !== user.id || p.provider !== 'manual') throw new UserError("To'lov topilmadi")
  if (p.status !== 'pending') throw new UserError("Bu to'lov allaqachon yakunlangan")
  if (decision === 'pay') {
    await markPaymentPaid(p.id, `test-${p.id}`)
  } else {
    await markPaymentFailed(p.id, 'failed')
  }
  await audit({ actorId: user.id, action: decision === 'pay' ? 'payment.test_paid' : 'payment.test_cancelled', entityType: 'payment', entityId: p.id })
  redirect(safeNext(returnPath) ?? `/tolov/natija?paymentId=${p.id}`)
})
