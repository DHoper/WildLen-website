import SunCalc from 'suncalc'
import tzlookup from '@photostructure/tz-lookup'
import { fmtDateTime, fmtTime, zonedParts } from './datetime'

/**
 * Natural-light helpers for photographers (sun & moon via SunCalc).
 *
 * Light phases follow common photography conventions, by sun altitude:
 *   night       < -6°   (after civil twilight)
 *   blue        -6°…0°  (civil twilight — "blue hour")
 *   golden      0°…6°   (low, warm sun — "golden hour")
 *   day         > 6°
 */
export type LightPhase = 'night' | 'blue' | 'golden' | 'day'

const DEG = 180 / Math.PI

export const sunAltitude = (date: Date, lat: number, lng: number) => SunCalc.getPosition(date, lat, lng).altitude * DEG

/** Compass bearing of the sun in degrees (0 = north, clockwise). */
export const sunAzimuth = (date: Date, lat: number, lng: number) => {
  // SunCalc's azimuth is measured from south, positive towards west.
  const az = SunCalc.getPosition(date, lat, lng).azimuth * DEG + 180
  return ((az % 360) + 360) % 360
}

export const phaseOfAltitude = (alt: number): LightPhase => (alt < -6 ? 'night' : alt < 0 ? 'blue' : alt < 6 ? 'golden' : 'day')

export const lightPhase = (date: Date, lat: number, lng: number): LightPhase => phaseOfAltitude(sunAltitude(date, lat, lng))

export interface Window {
  start: Date
  end: Date
}

export interface DayLight {
  sunrise: Date | null
  sunset: Date | null
  solarNoon: Date
  morningBlue: Window | null
  morningGolden: Window | null
  eveningGolden: Window | null
  eveningBlue: Window | null
  /** Hours of daylight (sunrise → sunset). */
  dayLength: number | null
  /** Sun altitude at solar noon, degrees. */
  noonAltitude: number
  /** 'polar-day' / 'polar-night' near the poles, otherwise 'normal'. */
  kind: 'normal' | 'polar-day' | 'polar-night'
}

const valid = (d: Date | undefined) => (d && !Number.isNaN(d.getTime()) ? d : null)
const win = (a: Date | undefined, b: Date | undefined): Window | null => {
  const s = valid(a)
  const e = valid(b)
  return s && e ? { start: s, end: e } : null
}

/** Light windows for the day containing `date` at a location. */
export const dayLight = (date: Date, lat: number, lng: number): DayLight => {
  const t = SunCalc.getTimes(date, lat, lng)
  const noonAltitude = sunAltitude(t.solarNoon, lat, lng)
  const sunrise = valid(t.sunrise)
  const sunset = valid(t.sunset)
  return {
    sunrise,
    sunset,
    solarNoon: t.solarNoon,
    // dawn = sun at -6°, sunrise ≈ 0°, goldenHourEnd = +6° (SunCalc conventions)
    morningBlue: win(t.dawn, t.sunrise),
    morningGolden: win(t.sunrise, t.goldenHourEnd),
    eveningGolden: win(t.goldenHour, t.sunset),
    eveningBlue: win(t.sunset, t.dusk),
    dayLength: sunrise && sunset ? (sunset.getTime() - sunrise.getTime()) / 3600_000 : null,
    noonAltitude,
    kind: sunrise ? 'normal' : noonAltitude > 0 ? 'polar-day' : 'polar-night'
  }
}

export type MoonPhaseKey = 'new' | 'waxingCrescent' | 'firstQuarter' | 'waxingGibbous' | 'full' | 'waningGibbous' | 'lastQuarter' | 'waningCrescent'

export interface MoonInfo {
  /** 0–1 lit fraction. */
  illumination: number
  phase: MoonPhaseKey
  rise: Date | null
  set: Date | null
}

const MOON_PHASES: MoonPhaseKey[] = ['new', 'waxingCrescent', 'firstQuarter', 'waxingGibbous', 'full', 'waningGibbous', 'lastQuarter', 'waningCrescent']

export const moonInfo = (date: Date, lat: number, lng: number): MoonInfo => {
  const ill = SunCalc.getMoonIllumination(date)
  const times = SunCalc.getMoonTimes(date, lat, lng)
  return {
    illumination: ill.fraction,
    phase: MOON_PHASES[Math.round(ill.phase * 8) % 8]!,
    rise: valid(times.rise),
    set: valid(times.set)
  }
}

/** Moon emoji-free glyph path data is overkill; a simple lit-fraction is rendered by components. */

/**
 * Sun altitude sampled across a day (every `step` minutes from local midnight in the
 * viewer's timezone), for drawing the day's light curve.
 */
export const altitudeCurve = (day: Date, lat: number, lng: number, step = 15) => {
  const start = new Date(day)
  start.setHours(0, 0, 0, 0)
  return Array.from({ length: (24 * 60) / step + 1 }, (_, i) => {
    const t = new Date(start.getTime() + i * step * 60_000)
    return { t, alt: sunAltitude(t, lat, lng) }
  })
}

/** Solar-time hour buckets → labels for charts (0–23). */
export const HOUR_PHASE_HINT: Record<number, LightPhase> = Object.fromEntries(
  Array.from({ length: 24 }, (_, h) => [h, h < 5 || h >= 20 ? 'night' : h < 6 || h >= 19 ? 'blue' : h < 8 || h >= 17 ? 'golden' : 'day'])
) as Record<number, LightPhase>

/** Format a time in a fixed IANA zone or the browser's zone. */
export const hm = (d: Date | null | undefined, _locale: string, timeZone?: string) => (d ? fmtTime(d, timeZone) : '—')

/** UTC offset of `timeZone` at instant `at`, in minutes (DST-aware). */
export const offsetMinutes = (timeZone: string, at: Date) => {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit'
  }).formatToParts(at)
  const get = (type: string) => Number(parts.find((p) => p.type === type)?.value ?? 0)
  const asUtc = Date.UTC(get('year'), get('month') - 1, get('day'), get('hour'), get('minute'), get('second'))
  return Math.round((asUtc - Math.floor(at.getTime() / 1000) * 1000) / 60_000)
}

const offsetLabel = (mins: number) => {
  const sign = mins >= 0 ? '+' : '−'
  const a = Math.abs(mins)
  return `UTC${sign}${Math.floor(a / 60)}${a % 60 ? ':' + String(a % 60).padStart(2, '0') : ''}`
}

/**
 * The IANA time zone at a location (from time-zone boundary data), with its UTC offset
 * at `at` — so local times are right everywhere, including daylight saving time.
 */
export const zoneAt = (lat: number, lng: number, at: Date = new Date()) => {
  let timeZone: string
  try {
    timeZone = tzlookup(lat, lng)
  } catch {
    const h = Math.round(lng / 15)
    timeZone = h === 0 ? 'Etc/GMT' : `Etc/GMT${h > 0 ? '-' : '+'}${Math.abs(h)}`
  }
  const offset = offsetMinutes(timeZone, at)
  return { timeZone, offset, label: offsetLabel(offset) }
}

/** Local wall-clock date + time in `timeZone` → the UTC instant. */
export const zonedToUtc = (date: string, time: string, timeZone: string) => {
  const guess = Date.parse(`${date}T${time}:00Z`)
  const first = guess - offsetMinutes(timeZone, new Date(guess)) * 60_000
  // Re-check across a DST change.
  return new Date(guess - offsetMinutes(timeZone, new Date(first)) * 60_000)
}

/** YYYY-MM-DD of an instant in `timeZone`. */
export const localDateIn = (at: Date, timeZone: string) => {
  const p = zonedParts(at, timeZone)
  return `${p.year}-${String(p.month).padStart(2, '0')}-${String(p.day).padStart(2, '0')}`
}

/** Format an instant as local date + time in `timeZone`. */
export const localDateTime = (iso: string | Date, timeZone: string, locale: string) => fmtDateTime(iso, locale, timeZone)
