/** Deal state machine (pure). initiated → escrow_funded → signed → completed; cancel allowed before signed. */

export type DealStatus = 'initiated' | 'escrow_funded' | 'signed' | 'completed' | 'cancelled'
export type DealRole = 'buyer' | 'seller' | 'realtor' | 'admin'
export type DealAction = 'payEscrow' | 'sign' | 'confirmHandover' | 'cancel'

export const OPEN_DEAL_STATUSES: readonly DealStatus[] = ['initiated', 'escrow_funded', 'signed']
/** A property is reserved by a deal once its escrow is funded. */
export const RESERVING_DEAL_STATUSES: readonly DealStatus[] = ['escrow_funded', 'signed']

export const DEAL_STEPS = ['initiated', 'escrow_funded', 'signed', 'completed'] as const satisfies readonly DealStatus[]

const RULES: Record<DealAction, { from: readonly DealStatus[]; roles: readonly DealRole[] }> = {
  payEscrow: { from: ['initiated'], roles: ['buyer'] },
  sign: { from: ['escrow_funded'], roles: ['buyer', 'seller'] },
  confirmHandover: { from: ['signed'], roles: ['seller'] },
  cancel: { from: ['initiated', 'escrow_funded'], roles: ['buyer', 'seller'] },
}

export function canDo(action: DealAction, status: DealStatus, role: DealRole): boolean {
  const r = RULES[action]
  return r.from.includes(status) && r.roles.includes(role)
}

export function allowedActions(status: DealStatus, role: DealRole): DealAction[] {
  return (Object.keys(RULES) as DealAction[]).filter((a) => canDo(a, status, role))
}

export function dealRole(deal: { buyerId: string; sellerId: string; realtorId: string | null }, userId: string, isAdmin: boolean): DealRole | null {
  if (deal.buyerId === userId) return 'buyer'
  if (deal.sellerId === userId) return 'seller'
  if (deal.realtorId === userId) return 'realtor'
  return isAdmin ? 'admin' : null
}

/** Index of the step reached on the timeline; -1 for cancelled deals. */
export function stepIndex(status: DealStatus): number {
  return (DEAL_STEPS as readonly DealStatus[]).indexOf(status)
}
