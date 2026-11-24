import type { TripDifficulty } from '~/api'
import { zonedParts } from './datetime'

/** Badge colours per difficulty: tinted pill + a solid dot. */
export const DIFFICULTY_STYLE: Record<TripDifficulty, { pill: string; dot: string }> = {
  EASY: { pill: 'bg-forest-100 text-forest-800', dot: 'bg-forest-500' },
  MODERATE: { pill: 'bg-ochre-100 text-ochre-700', dot: 'bg-ochre-500' },
  HARD: { pill: 'bg-rust-100 text-rust-600', dot: 'bg-rust-500' }
}

/** Whole calendar days from `now` until `startsAt`, both read in the trip's local zone. */
export const daysUntil = (startsAt: string, now: number, timeZone: string) => {
  const a = zonedParts(now, timeZone)
  const b = zonedParts(startsAt, timeZone)
  return Math.round((Date.UTC(b.year, b.month - 1, b.day) - Date.UTC(a.year, a.month - 1, a.day)) / 86_400_000)
}

/** Split a free-text gear list ("400mm、單腳架、防蚊液") into items. */
export const gearItems = (gear: string) =>
  gear
    .split(/[、,，;；\n]+/)
    .map((s) => s.trim())
    .filter(Boolean)
