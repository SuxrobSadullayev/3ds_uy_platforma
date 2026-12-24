/** Viewing-appointment slot rules (TZ 3.2). Asia/Tashkent is UTC+5 all year (no DST). */

export const TASHKENT_OFFSET_MIN = 5 * 60
export const APPOINTMENT_MAX_DAYS_AHEAD = 60
export const APPOINTMENT_GAP_MIN = 30
/** Viewing slots start every 30 minutes from 09:00 to 19:30 so a viewing ends by 20:00. */
export const APPOINTMENT_SLOTS: readonly string[] = Array.from({ length: 22 }, (_, i) => {
  const minutes = 9 * 60 + i * 30
  return `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${minutes % 60 === 0 ? '00' : '30'}`
})

export type SlotError = 'invalid' | 'past' | 'too_far' | 'outside_hours'

/** "2027-01-15" + "10:30" (Tashkent wall time) -> Date, or null when malformed. */
export function tashkentDateTime(date: string, time: string): Date | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !/^\d{2}:\d{2}$/.test(time)) return null
  const d = new Date(`${date}T${time}:00+05:00`)
  if (Number.isNaN(d.getTime())) return null
  // reject rolled-over dates such as 2027-02-31
  const back = tashkentParts(d)
  return back.date === date && back.time === time ? d : null
}

/** Tashkent wall-clock date ("YYYY-MM-DD") and time ("HH:MM") of an instant. */
export function tashkentParts(d: Date): { date: string; time: string } {
  const iso = new Date(d.getTime() + TASHKENT_OFFSET_MIN * 60_000).toISOString()
  return { date: iso.slice(0, 10), time: iso.slice(11, 16) }
}

export function validateSlot(date: string, time: string, now: Date = new Date()): { ok: true; at: Date } | { ok: false; error: SlotError } {
  const at = tashkentDateTime(date, time)
  if (!at) return { ok: false, error: 'invalid' }
  if (!APPOINTMENT_SLOTS.includes(time)) return { ok: false, error: 'outside_hours' }
  if (at.getTime() <= now.getTime()) return { ok: false, error: 'past' }
  if (at.getTime() > now.getTime() + APPOINTMENT_MAX_DAYS_AHEAD * 86_400_000) return { ok: false, error: 'too_far' }
  return { ok: true, at }
}

export type AppointmentStatus = 'requested' | 'confirmed' | 'cancelled' | 'completed'

/** Allowed host transitions. `completed` only once the viewing time has passed. */
export function canHostTransition(from: AppointmentStatus, to: AppointmentStatus, scheduledAt: Date, now: Date = new Date()): boolean {
  if (from === 'requested') return to === 'confirmed' || to === 'cancelled'
  if (from === 'confirmed') return to === 'cancelled' || (to === 'completed' && scheduledAt.getTime() <= now.getTime())
  return false
}
