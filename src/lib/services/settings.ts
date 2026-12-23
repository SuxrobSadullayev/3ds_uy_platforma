import 'server-only'
import { eq } from 'drizzle-orm'
import { z } from 'zod'
import { getDb, schema } from '@/lib/db'

/** Platform settings managed by the super admin, with safe defaults (TZ 2.2, 8). */
export const settingsSchema = z.object({
  commissionPercent: z.number().min(0).max(10),
  realtorCommissionPercent: z.number().min(0).max(10),
  auctionParticipationFee: z.number().int().min(0),
  premiumListingMonthly: z.number().int().min(0),
  paymentProviders: z.array(z.enum(['payme', 'click', 'uzum', 'manual'])),
})

export type PlatformSettings = z.infer<typeof settingsSchema>

export const DEFAULT_SETTINGS: PlatformSettings = {
  commissionPercent: 2,
  realtorCommissionPercent: 1,
  auctionParticipationFee: 250_000,
  premiumListingMonthly: 1_200_000,
  paymentProviders: ['payme', 'click'],
}

export async function getSettings(): Promise<PlatformSettings> {
  const [row] = await getDb().select().from(schema.platformSettings).where(eq(schema.platformSettings.key, 'platform')).limit(1)
  const parsed = settingsSchema.partial().safeParse(row?.value ?? {})
  return { ...DEFAULT_SETTINGS, ...(parsed.success ? parsed.data : {}) }
}

export async function saveSettings(value: PlatformSettings, actorId: string): Promise<void> {
  const v = settingsSchema.parse(value)
  await getDb()
    .insert(schema.platformSettings)
    .values({ key: 'platform', value: v, updatedById: actorId })
    .onConflictDoUpdate({ target: schema.platformSettings.key, set: { value: v, updatedById: actorId, updatedAt: new Date() } })
}
