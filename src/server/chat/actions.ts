'use server'

import { and, eq, isNull, ne } from 'drizzle-orm'
import { z } from 'zod'
import { action, UserError } from '@/lib/action'
import { requireUser } from '@/lib/auth/rbac'
import { getDb, schema } from '@/lib/db'
import { dictionaries } from '@/lib/i18n/dictionaries'
import { isLocale } from '@/lib/i18n/config'
import { rateLimit } from '@/lib/rate-limit'
import { newStorageKey, putObject, sniffMatches, deleteObject } from '@/lib/services/storage'
import { uuid } from '@/lib/validation/common'
import { getParticipantConversation, toChatMessage, type ChatMessage } from './queries'
import { signalConversation } from './realtime'
import { CHAT_ATTACHMENT_MAX_BYTES, CHAT_ATTACHMENT_MIME, CHAT_BODY_MAX, safeFileName } from './rules'

const sendSchema = z.object({
  conversationId: uuid,
  body: z.string().max(CHAT_BODY_MAX, `Xabar ${CHAT_BODY_MAX} belgidan oshmasin`).optional(),
  file: z.instanceof(File).optional(),
})

export const sendMessage = action(sendSchema, async (input): Promise<ChatMessage> => {
  const user = await requireUser()
  if (!(await rateLimit(`chat-send:${user.id}`, 30, 60))) {
    throw new UserError("Juda ko'p xabar yuborildi. Bir daqiqadan so'ng qayta urinib ko'ring")
  }
  const conv = await getParticipantConversation(user.id, input.conversationId)
  if (!conv) throw new UserError('Suhbat topilmadi')

  const body = input.body?.trim() ?? ''
  const file = input.file && input.file.size > 0 ? input.file : undefined
  if (!body && !file) throw new UserError("Xabar matnini kiriting yoki fayl biriktiring")

  let attachment: { key: string; name: string } | null = null
  if (file) {
    if (!(CHAT_ATTACHMENT_MIME as readonly string[]).includes(file.type)) {
      throw new UserError('Faqat rasm (JPG, PNG, WEBP) yoki PDF yuborish mumkin')
    }
    if (file.size > CHAT_ATTACHMENT_MAX_BYTES) throw new UserError('Fayl hajmi 10 MB dan oshmasin')
    const bytes = new Uint8Array(await file.arrayBuffer())
    if (!sniffMatches(file.type, bytes.subarray(0, 16))) throw new UserError('Fayl mazmuni uning turiga mos emas')
    const key = newStorageKey('chat', file.type)
    await putObject(key, bytes, file.type)
    attachment = { key, name: safeFileName(file.name, file.type) }
  }

  const recipientId = conv.buyerId === user.id ? conv.sellerId : conv.buyerId
  const db = getDb()
  try {
    const row = await db.transaction(async (tx) => {
      const [m] = await tx
        .insert(schema.messages)
        .values({
          conversationId: conv.id,
          senderId: user.id,
          body,
          attachmentKey: attachment?.key ?? null,
          attachmentName: attachment?.name ?? null,
        })
        .returning()
      if (!m) throw new Error('message insert returned nothing')
      await tx.update(schema.conversations).set({ lastMessageAt: m.createdAt }).where(eq(schema.conversations.id, conv.id))

      // One unread in-app notification per conversation at a time, so a busy chat does not flood the bell.
      const link = `/xabarlar/${conv.id}`
      const [pending] = await tx
        .select({ id: schema.notifications.id })
        .from(schema.notifications)
        .where(
          and(
            eq(schema.notifications.userId, recipientId),
            eq(schema.notifications.kind, 'message'),
            eq(schema.notifications.link, link),
            isNull(schema.notifications.readAt),
          ),
        )
        .limit(1)
      if (!pending) {
        const [recipient] = await tx
          .select({ locale: schema.users.locale })
          .from(schema.users)
          .where(eq(schema.users.id, recipientId))
          .limit(1)
        const locale = recipient?.locale
        const t = dictionaries[isLocale(locale) ? locale : 'uz'].buyer.jobs
        await tx.insert(schema.notifications).values({
          userId: recipientId,
          kind: 'message',
          title: t.chatTitle.replace('{name}', user.fullName),
          body: body ? body.slice(0, 140) : t.chatAttachment,
          link,
        })
      }
      await signalConversation(conv.id, { kind: 'message' }, tx)
      return m
    })
    return toChatMessage(row)
  } catch (err) {
    if (attachment) await deleteObject(attachment.key).catch(() => undefined)
    throw err
  }
})

/** Marks the other side's messages as read and clears the conversation's chat notifications. */
export const markConversationRead = action(z.object({ conversationId: uuid }), async ({ conversationId }) => {
  const user = await requireUser()
  const conv = await getParticipantConversation(user.id, conversationId)
  if (!conv) throw new UserError('Suhbat topilmadi')
  const now = new Date()
  await getDb().transaction(async (tx) => {
    const updated = await tx
      .update(schema.messages)
      .set({ readAt: now })
      .where(and(eq(schema.messages.conversationId, conv.id), ne(schema.messages.senderId, user.id), isNull(schema.messages.readAt)))
      .returning({ id: schema.messages.id })
    await tx
      .update(schema.notifications)
      .set({ readAt: now })
      .where(
        and(
          eq(schema.notifications.userId, user.id),
          eq(schema.notifications.kind, 'message'),
          eq(schema.notifications.link, `/xabarlar/${conv.id}`),
          isNull(schema.notifications.readAt),
        ),
      )
    if (updated.length > 0) await signalConversation(conv.id, { kind: 'read', readerId: user.id }, tx)
  })
})
