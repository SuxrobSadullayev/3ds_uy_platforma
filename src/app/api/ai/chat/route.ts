import { createGoogleGenerativeAI } from '@ai-sdk/google'
import { isStepCount, streamText, tool } from 'ai'
import { NextResponse, type NextRequest } from 'next/server'
import { z } from 'zod'
import { clientInfo, getCurrentUser } from '@/lib/auth/session'
import { env } from '@/lib/env'
import { getT } from '@/lib/i18n/server'
import { rateLimit } from '@/lib/rate-limit'
import { estimatePropertyPrice, fallbackAnswer, getPropertyFacts, searchInput, searchProperties, systemPrompt } from '@/server/ai/assistant'

export const dynamic = 'force-dynamic'

const MAX_INPUT = 1000
const MAX_BODY_BYTES = 64 * 1024

const bodySchema = z.object({
  messages: z
    .array(z.object({ role: z.enum(['user', 'assistant']), content: z.string().trim().min(1).max(4000) }))
    .min(1)
    .max(20),
  propertyId: z.string().uuid().optional(),
})

const textHeaders = { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store' }

/**
 * Uzbek AI assistant (TZ 5.4). Streams plain text. Uses Gemini with platform tools when
 * GOOGLE_GENERATIVE_AI_API_KEY is set, otherwise a deterministic FAQ engine.
 * Message contents are never logged.
 */
export async function POST(req: NextRequest) {
  const t = (await getT()).ai.widget
  const raw = await req.text()
  if (raw.length > MAX_BODY_BYTES) return NextResponse.json({ error: t.tooLong }, { status: 413 })
  let json: unknown
  try {
    json = JSON.parse(raw)
  } catch {
    return NextResponse.json({ error: 'invalid json' }, { status: 400 })
  }
  const parsed = bodySchema.safeParse(json)
  if (!parsed.success) return NextResponse.json({ error: 'invalid request' }, { status: 400 })
  const { messages, propertyId } = parsed.data
  const last = messages[messages.length - 1]!
  if (last.role !== 'user') return NextResponse.json({ error: 'invalid request' }, { status: 400 })
  if (last.content.length > MAX_INPUT) return NextResponse.json({ error: t.tooLong }, { status: 400 })

  const [user, { ip }] = await Promise.all([getCurrentUser(), clientInfo()])
  const key = user ? `ai:u:${user.id}` : `ai:ip:${ip ?? 'unknown'}`
  if (!(await rateLimit(key, 20, 300))) return NextResponse.json({ error: t.rateLimited }, { status: 429 })

  const property = propertyId ? await getPropertyFacts(propertyId) : null
  const apiKey = env().GOOGLE_GENERATIVE_AI_API_KEY
  if (!apiKey) return new Response(fallbackAnswer(last.content, property), { headers: textHeaders })

  const google = createGoogleGenerativeAI({ apiKey })
  const result = streamText({
    model: google('gemini-2.5-flash'),
    instructions: systemPrompt(property),
    messages: messages.map((m) => ({ role: m.role, content: m.content })),
    maxOutputTokens: 1024,
    stopWhen: isStepCount(5),
    abortSignal: req.signal,
    tools: {
      searchProperties: tool({
        description: "Platforma katalogidagi faol e'lonlarni filtrlar bo'yicha qidiradi (eng ko'pi 5 ta).",
        inputSchema: searchInput,
        execute: (input) => searchProperties(input),
      }),
      getProperty: tool({
        description: "Mulk ID bo'yicha asosiy faktlar: narx, maydon, xonalar, qavat, manzil, ipoteka/R2O.",
        inputSchema: z.object({ id: z.string().uuid() }),
        execute: async ({ id }) => (await getPropertyFacts(id)) ?? { error: 'not_found' },
      }),
      estimatePrice: tool({
        description: "Mulkning AI (AVM) taxminiy bozor qiymati: oraliq va ishonchlilik. Ma'lumot yetarli bo'lmasa ok=false.",
        inputSchema: z.object({ propertyId: z.string().uuid() }),
        execute: ({ propertyId: id }) => estimatePropertyPrice(id),
      }),
    },
    onError: ({ error }) => {
      // no message content here: only the error itself
      console.error('[ai/chat] stream error', error instanceof Error ? error.message : error)
    },
  })
  return result.toTextStreamResponse({ headers: textHeaders })
}
