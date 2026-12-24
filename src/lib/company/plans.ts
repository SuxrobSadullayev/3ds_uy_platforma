/** Company subscription plans (TZ 8). Prices are whole so'm per 30-day period. */
export const PLAN_IDS = ['standard', 'pro'] as const
export type PlanId = (typeof PLAN_IDS)[number]

export const PLANS: Record<PlanId, { monthlyPrice: number; maxListings: number | null }> = {
  standard: { monthlyPrice: 1_300_000, maxListings: 10 },
  pro: { monthlyPrice: 3_900_000, maxListings: null },
}

/** Statuses that occupy a plan slot: live listings and those waiting to go live. */
export const SLOT_STATUSES = ['active', 'pending'] as const

export function hasActivePeriod(planUntil: Date | null, now: Date = new Date()): boolean {
  return planUntil !== null && planUntil.getTime() > now.getTime()
}

/**
 * Plan whose limits apply now. Pro limits need a paid, unexpired period; otherwise the
 * organization is on standard limits (new companies can list without paying first).
 */
export function effectivePlan(org: { plan: PlanId; planUntil: Date | null }, now: Date = new Date()): PlanId {
  return org.plan === 'pro' && hasActivePeriod(org.planUntil, now) ? 'pro' : 'standard'
}

/** Whether one more listing may take a slot, given how many already do (excluding this one). */
export function canOccupySlot(plan: PlanId, occupied: number): boolean {
  const max = PLANS[plan].maxListings
  return max === null || occupied < max
}

export type SubscriptionDecision =
  | { ok: true; setPlan: boolean; amount: number }
  | { ok: false; reason: 'planLocked'; until: Date }

/**
 * Buying or extending a subscription. The paid-payment effect (owned by payments fulfillment)
 * only extends planUntil, so the plan itself is stored when the payment is created — allowed
 * only while there is no active paid period. During an active period only the current plan
 * can be extended; switching takes effect with the first payment after the period ends.
 */
export function decideSubscription(org: { plan: PlanId; planUntil: Date | null }, wanted: PlanId, now: Date = new Date()): SubscriptionDecision {
  const active = hasActivePeriod(org.planUntil, now)
  if (active && wanted !== org.plan) return { ok: false, reason: 'planLocked', until: org.planUntil as Date }
  return { ok: true, setPlan: !active && wanted !== org.plan, amount: PLANS[wanted].monthlyPrice }
}
