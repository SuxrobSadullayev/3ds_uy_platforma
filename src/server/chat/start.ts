'use server'

import { eq, sql } from 'drizzle-orm'
import { z } from 'zod'
import { action, UserError, type ActionResult } from '@/lib/action'
import { audit } from '@/lib/audit'
import { requireUser } from '@/lib/auth/rbac'
import { getDb, schema } from '@/lib/db'
import { rateLimit } from '@/lib/rate-limit'
import { notify } from '@/lib/services/notify'
import { signalConversation } from '@/server/chat/realtime'

const start = action(
  z.object({
    propertyId: z.string().uuid(),
    firstMessage: z.string().trim().min(1, 'Xabar matnini kiriting').max(2000, 'Xabar 2000 belgidan oshmasin'),
  }),
  async ({ propertyId, firstMessage }) => {
    const user = await requireUser()
    if (!(await rateLimit(`chat-start:${user.id}`, 20, 3600))) throw new UserError("Juda ko'p so'rov. Birozdan so'ng urinib ko'ring")
    const db = getDb()
    const [prop] = await db
      .select({ ownerId: schema.properties.ownerId, status: schema.properties.status, title: schema.properties.title })
      .from(schema.properties)
      .where(eq(schema.properties.id, propertyId))
      .limit(1)
    if (!prop || prop.status !== 'active') throw new UserError("E'lon topilmadi yoki faol emas")
    if (prop.ownerId === user.id) throw new UserError("O'z e'loningizga xabar yubora olmaysiz")

    const conversationId = await db.transaction(async (tx) => {
      const [conv] = await tx
        .insert(schema.conversations)
        .values({ propertyId, buyerId: user.id, sellerId: prop.ownerId })
        .onConflictDoUpdate({
          target: [schema.conversations.propertyId, schema.conversations.buyerId],
          set: { lastMessageAt: sql`now()` },
        })
        .returning({ id: schema.conversations.id, createdAt: schema.conversations.createdAt, lastMessageAt: schema.conversations.lastMessageAt })
      if (!conv) throw new Error('conversation upsert returned no row')
      await tx.insert(schema.messages).values({ conversationId: conv.id, senderId: user.id, body: firstMessage })
      await signalConversation(conv.id, { kind: 'message' }, tx)
      await tx.insert(schema.propertyEvents).values({ userId: user.id, propertyId, kind: 'inquiry' })
      await notify(
        [prop.ownerId],
        { kind: 'message', title: 'Yangi xabar', body: `${user.fullName}: «${prop.title}» bo'yicha xabar yubordi`, link: `/xabarlar/${conv.id}` },
        tx,
      )
      if (conv.createdAt.getTime() === conv.lastMessageAt.getTime()) {
        await audit({ actorId: user.id, action: 'conversation.start', entityType: 'conversation', entityId: conv.id, metadata: { propertyId } }, tx)
      }
      return conv.id
    })
    return { conversationId }
  },
)

/** Opens (or reuses) the buyer↔seller conversation for a listing and sends the first message. */
export async function startConversation(propertyId: string, firstMessage: string): Promise<ActionResult<{ conversationId: string }>> {
  return start({ propertyId, firstMessage })
}
