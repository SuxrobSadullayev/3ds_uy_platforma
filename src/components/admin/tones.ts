type Tone = 'neutral' | 'brand' | 'success' | 'warning' | 'danger'

/** Badge tone for any status value used in the admin tables. */
export function statusTone(status: string): Tone {
  switch (status) {
    case 'active':
    case 'paid':
    case 'verified':
    case 'completed':
      return 'success'
    case 'pending':
    case 'initiated':
    case 'escrow_funded':
    case 'signed':
      return 'warning'
    case 'blocked':
    case 'failed':
    case 'rejected':
    case 'cancelled':
      return 'danger'
    case 'refunded':
      return 'brand'
    default:
      return 'neutral'
  }
}
