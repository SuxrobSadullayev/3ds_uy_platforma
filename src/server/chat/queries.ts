import 'server-only'
import { and, asc, desc, eq, gte, isNull, ne, or, sql } from 'drizzle-orm'
import { alias } from 'drizzle-orm/pg-core'
import { getDb, schema } from '@/lib/db'

const c = schema.conversations
const msg = schema.messages
const prop = schema.properties

export type ChatAttachment = { name: string; kind: 'image' | 'pdf' }
export type ChatMessage = {
  id: string
  senderId: string
  body: string
  attachment: ChatAttachment | null
  readAt: string | null
  createdAt: string
}

type MessageRow = typeof msg.$inferSelect

export function toChatMessage(m: MessageRow): ChatMessage {
  return {
    id: m.id,
    senderId: m.senderId,
    body: m.body,
    attachment: m.attachmentKey
      ? { name: m.attachmentName ?? 'file', kind: m.attachmentKey.endsWith('.pdf') ? 'pdf' : 'image' }
      : null,
    readAt: m.readAt?.toISOString() ?? null,
    createdAt: m.createdAt.toISOString(),
  }
}

/** The conversation if the user takes part in it (buyer or seller side), otherwise null. */
export async function getParticipantConversation(userId: string, conversationId: string) {
  const [row] = await getDb()
    .select()
    .from(c)
    .where(and(eq(c.id, conversationId), or(eq(c.buyerId, userId), eq(c.sellerId, userId))))
    .limit(1)
  return row ?? null
}

const coverKey = sql<string | null>`(
  select ${schema.propertyMedia.storageKey} from ${schema.propertyMedia}
  where ${schema.propertyMedia.propertyId} = ${c.propertyId} and ${schema.propertyMedia.kind} = 'image'
  order by ${schema.propertyMedia.sortOrder} asc limit 1
)`

export type ConversationListItem = {
  id: string
  propertyId: string | null
  propertyTitle: string | null
  imageKey: string | null
  otherName: string
  side: 'buyer' | 'seller'
  lastMessageAt: Date
  lastBody: string | null
  lastHasAttachment: boolean
  lastFromMe: boolean
  unread: number
}

export async function listConversations(userId: string): Promise<ConversationListItem[]> {
  const buyer = alias(schema.users, 'buyer')
  const seller = alias(schema.users, 'seller')
  const rows = await getDb()
    .select({
      id: c.id,
      propertyId: c.propertyId,
      propertyTitle: prop.title,
      imageKey: coverKey,
      buyerId: c.buyerId,
      buyerName: buyer.fullName,
      sellerName: seller.fullName,
      lastMessageAt: c.lastMessageAt,
      last: sql<{ body: string; sender_id: string; attachment_key: string | null } | null>`(
        select json_build_object('body', m.body, 'sender_id', m.sender_id, 'attachment_key', m.attachment_key)
        from ${msg} m where m.conversation_id = ${c.id} order by m.created_at desc limit 1
      )`,
      unread: sql<number>`(
        select count(*)::int from ${msg} m
        where m.conversation_id = ${c.id} and m.sender_id <> ${userId} and m.read_at is null
      )`,
    })
    .from(c)
    .innerJoin(buyer, eq(c.buyerId, buyer.id))
    .innerJoin(seller, eq(c.sellerId, seller.id))
    .leftJoin(prop, eq(c.propertyId, prop.id))
    .where(or(eq(c.buyerId, userId), eq(c.sellerId, userId)))
    .orderBy(desc(c.lastMessageAt))
    .limit(200)
  return rows.map((r) => {
    const side = r.buyerId === userId ? 'buyer' : 'seller'
    return {
      id: r.id,
      propertyId: r.propertyId,
      propertyTitle: r.propertyTitle,
      imageKey: r.imageKey,
      otherName: side === 'buyer' ? r.sellerName : r.buyerName,
      side,
      lastMessageAt: r.lastMessageAt,
      lastBody: r.last?.body ?? null,
      lastHasAttachment: Boolean(r.last?.attachment_key),
      lastFromMe: r.last?.sender_id === userId,
      unread: r.unread,
    }
  })
}

const THREAD_LIMIT = 200

export type ThreadData = {
  id: string
  propertyId: string | null
  propertyTitle: string | null
  imageKey: string | null
  otherName: string
  side: 'buyer' | 'seller'
  messages: ChatMessage[]
  /** true when older messages exist beyond the loaded window */
  truncated: boolean
}

export async function getThread(userId: string, conversationId: string): Promise<ThreadData | null> {
  const conv = await getParticipantConversation(userId, conversationId)
  if (!conv) return null
  const db = getDb()
  const side = conv.buyerId === userId ? 'buyer' : 'seller'
  const otherId = side === 'buyer' ? conv.sellerId : conv.buyerId
  const [[other], [property], recent] = await Promise.all([
    db.select({ fullName: schema.users.fullName }).from(schema.users).where(eq(schema.users.id, otherId)).limit(1),
    conv.propertyId
      ? db
          .select({ title: prop.title, imageKey: coverKey })
          .from(c)
          .innerJoin(prop, eq(c.propertyId, prop.id))
          .where(eq(c.id, conv.id))
          .limit(1)
      : Promise.resolve([]),
    db
      .select()
      .from(msg)
      .where(eq(msg.conversationId, conv.id))
      .orderBy(desc(msg.createdAt), desc(msg.id))
      .limit(THREAD_LIMIT + 1),
  ])
  return {
    id: conv.id,
    propertyId: conv.propertyId,
    propertyTitle: property?.title ?? null,
    imageKey: property?.imageKey ?? null,
    otherName: other?.fullName ?? '',
    side,
    messages: recent.slice(0, THREAD_LIMIT).reverse().map(toChatMessage),
    truncated: recent.length > THREAD_LIMIT,
  }
}

/** Messages created at or after `since` (millisecond cursor; callers de-duplicate by id). */
export async function messagesSince(conversationId: string, since: Date): Promise<ChatMessage[]> {
  const rows = await getDb()
    .select()
    .from(msg)
    .where(and(eq(msg.conversationId, conversationId), gte(msg.createdAt, since)))
    .orderBy(asc(msg.createdAt), asc(msg.id))
    .limit(200)
  return rows.map(toChatMessage)
}

export async function unreadMessagesCount(userId: string): Promise<number> {
  const [row] = await getDb()
    .select({ n: sql<number>`count(*)::int` })
    .from(msg)
    .innerJoin(c, eq(msg.conversationId, c.id))
    .where(and(or(eq(c.buyerId, userId), eq(c.sellerId, userId)), ne(msg.senderId, userId), isNull(msg.readAt)))
  return row?.n ?? 0
}

/** Attachment of a message, only for participants of its conversation. */
export async function getAttachmentForUser(userId: string, messageId: string): Promise<{ key: string; name: string } | null> {
  const [row] = await getDb()
    .select({ key: msg.attachmentKey, name: msg.attachmentName })
    .from(msg)
    .innerJoin(c, eq(msg.conversationId, c.id))
    .where(and(eq(msg.id, messageId), or(eq(c.buyerId, userId), eq(c.sellerId, userId))))
    .limit(1)
  return row?.key ? { key: row.key, name: row.name ?? 'file' } : null
}
