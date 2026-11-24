import { offsetMinutes, zoneAt } from './light'

/**
 * Batch upload: grouping photos into outings and observations from their EXIF.
 *
 * - Outings: photos sorted by capture time; a new outing starts after a gap of more than
 *   4 hours, or when the photo is more than 5 km from the previous one with GPS.
 * - Observations: consecutive photos within 60 s and 50 m of each other are a burst of the
 *   same subject and start as one observation (the user can merge or split afterwards).
 */
export const SPLIT_GAP_MS = 4 * 3600_000
export const SPLIT_DISTANCE_KM = 5
export const BURST_GAP_MS = 60_000
export const BURST_DISTANCE_KM = 0.05

export interface Shot {
  key: string
  takenAt: Date | null
  lat: number | null
  lng: number | null
}

export const distanceKm = (a: { lat: number; lng: number }, b: { lat: number; lng: number }) => {
  const r = Math.PI / 180
  const x = Math.sin(((b.lat - a.lat) * r) / 2) ** 2 + Math.cos(a.lat * r) * Math.cos(b.lat * r) * Math.sin(((b.lng - a.lng) * r) / 2) ** 2
  return 12742 * Math.asin(Math.sqrt(x))
}

const pos = (s: Shot) => (s.lat !== null && s.lng !== null ? { lat: s.lat, lng: s.lng } : null)
const byTime = <T extends Shot>(a: T, b: T) => (a.takenAt?.getTime() ?? 0) - (b.takenAt?.getTime() ?? 0)

/** Splits shots into outings. Shots without a capture time join the last outing (or form one). */
export function splitIntoOutings<T extends Shot>(shots: T[]): T[][] {
  const timed = shots.filter((s) => s.takenAt).sort(byTime)
  const untimed = shots.filter((s) => !s.takenAt)
  const groups: T[][] = []
  let current: T[] = []
  let lastTime = 0
  let lastPos: { lat: number; lng: number } | null = null
  for (const s of timed) {
    const t = s.takenAt!.getTime()
    const p = pos(s)
    const far = p && lastPos && distanceKm(lastPos, p) > SPLIT_DISTANCE_KM
    if (current.length && (t - lastTime > SPLIT_GAP_MS || far)) {
      groups.push(current)
      current = []
      lastPos = null
    }
    current.push(s)
    lastTime = t
    if (p) lastPos = p
  }
  if (current.length) groups.push(current)
  if (untimed.length) {
    if (groups.length) groups[groups.length - 1]!.push(...untimed)
    else groups.push(untimed)
  }
  return groups
}

/** Groups an outing's shots into observations: bursts (≤ 60 s and ≤ 50 m apart) stay together. */
export function groupBursts<T extends Shot>(shots: T[]): T[][] {
  const timed = shots.filter((s) => s.takenAt).sort(byTime)
  const out: T[][] = []
  for (const s of timed) {
    const last = out[out.length - 1]
    const prev = last?.[last.length - 1]
    const close = prev && s.takenAt!.getTime() - prev.takenAt!.getTime() <= BURST_GAP_MS
    const near = !prev || !pos(prev) || !pos(s) || distanceKm(pos(prev)!, pos(s)!) <= BURST_DISTANCE_KM
    if (last && close && near && last.length < 10) last.push(s)
    else out.push([s])
  }
  // Without a time there is nothing to group by: one observation each.
  for (const s of shots.filter((x) => !x.takenAt)) out.push([s])
  return out
}

/** Mean position of the shots with GPS. */
export const centroid = (shots: Shot[]) => {
  const pts = shots.flatMap((s) => (pos(s) ? [pos(s)!] : []))
  if (!pts.length) return null
  return { lat: pts.reduce((a, p) => a + p.lat, 0) / pts.length, lng: pts.reduce((a, p) => a + p.lng, 0) / pts.length }
}

/**
 * EXIF capture times have no time zone. exifr returns them as the browser's local wall time;
 * re-read those wall-clock fields in the zone of the photo's location (when known), so a
 * photo taken at 06:30 in Kenya is 06:30 Nairobi time whatever the uploader's computer says.
 */
export const captureInstant = (wall: Date, lat: number | null, lng: number | null) => {
  if (lat === null || lng === null) return wall
  const tz = zoneAt(lat, lng, wall).timeZone
  const asUtc = Date.UTC(wall.getFullYear(), wall.getMonth(), wall.getDate(), wall.getHours(), wall.getMinutes(), wall.getSeconds())
  return new Date(asUtc - offsetMinutes(tz, new Date(asUtc)) * 60_000)
}
