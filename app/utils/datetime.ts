/**
 * Deterministic date/time formatting for server-rendered text.
 *
 * Node's ICU and the browser's ICU can render the same Intl format with different
 * whitespace (e.g. NARROW NO-BREAK SPACE), which breaks hydration. So we only take the
 * *numeric* fields from Intl (identical everywhere) and assemble strings ourselves.
 * Times without a place use the site's home zone so server and client always agree.
 */
export const SITE_TIME_ZONE = 'Asia/Taipei'

export interface ZonedParts {
  year: number
  month: number // 1–12
  day: number
  hour: number
  minute: number
  weekday: number // 0 = Sunday
}

const WEEKDAY_INDEX: Record<string, number> = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 }

export const zonedParts = (at: Date | string | number, timeZone: string = SITE_TIME_ZONE): ZonedParts => {
  const d = at instanceof Date ? at : new Date(at)
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone, hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric', weekday: 'short'
  }).formatToParts(d)
  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? ''
  return {
    year: Number(get('year')),
    month: Number(get('month')),
    day: Number(get('day')),
    hour: Number(get('hour')) % 24,
    minute: Number(get('minute')),
    weekday: WEEKDAY_INDEX[get('weekday')] ?? 0
  }
}

const pad = (n: number) => String(n).padStart(2, '0')
const MONTHS_EN = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
const MONTHS_EN_LONG = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']
const WEEK_EN = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']
const WEEK_EN_LONG = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']
const WEEK_ZH = ['日', '一', '二', '三', '四', '五', '六']

const en = (locale: string) => locale === 'en'

/** 06:42 */
export const fmtTime = (at: Date | string, timeZone?: string) => {
  const p = zonedParts(at, timeZone)
  return `${pad(p.hour)}:${pad(p.minute)}`
}
/** 2026/01/18 06:42 · 18 Jan 2026, 06:42 */
export const fmtDateTime = (at: Date | string, locale: string, timeZone?: string) => {
  const p = zonedParts(at, timeZone)
  return en(locale) ? `${p.day} ${MONTHS_EN[p.month - 1]} ${p.year}, ${pad(p.hour)}:${pad(p.minute)}` : `${p.year}/${pad(p.month)}/${pad(p.day)} ${pad(p.hour)}:${pad(p.minute)}`
}
/** 2026 年 1 月 18 日 · 18 Jan 2026 */
export const fmtDate = (at: Date | string, locale: string, timeZone?: string) => {
  const p = zonedParts(at, timeZone)
  return en(locale) ? `${p.day} ${MONTHS_EN[p.month - 1]} ${p.year}` : `${p.year} 年 ${p.month} 月 ${p.day} 日`
}
/** 2026年11月22日 星期日 · Sunday 22 November 2026 */
export const fmtLongDate = (at: Date | string, locale: string, timeZone?: string) => {
  const p = zonedParts(at, timeZone)
  return en(locale) ? `${WEEK_EN_LONG[p.weekday]} ${p.day} ${MONTHS_EN_LONG[p.month - 1]} ${p.year}` : `${p.year} 年 ${p.month} 月 ${p.day} 日（${WEEK_ZH[p.weekday]}）`
}
/** 11月22日 · 22 Nov */
export const fmtMonthDay = (at: Date | string, locale: string, timeZone?: string) => {
  const p = zonedParts(at, timeZone)
  return en(locale) ? `${p.day} ${MONTHS_EN[p.month - 1]}` : `${p.month}月${p.day}日`
}
/** 11月 · Nov */
export const fmtMonthShort = (month: number, locale: string) => (en(locale) ? MONTHS_EN[month - 1]! : `${month}月`)
/** 週日 · Sun */
export const fmtWeekday = (weekday: number, locale: string) => (en(locale) ? WEEK_EN[weekday]! : `週${WEEK_ZH[weekday]}`)
