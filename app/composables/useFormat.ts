import { differenceInDays, format, formatDistanceStrict } from 'date-fns'
import { enUS, zhTW } from 'date-fns/locale'
import type { Author, PhotoLicense, SpeciesRef } from '~/api'
import { fmtDate, fmtDateTime, fmtMonthDay, fmtMonthShort, zonedParts } from '~/utils/datetime'

/** Locale-aware date / number / name formatting. */
export const useFormat = () => {
  const { locale, t } = useI18n()
  const en = computed(() => locale.value === 'en')
  const dfLocale = computed(() => (en.value ? enUS : zhTW))
  // Relative times are computed against the server's render time (shared via the payload),
  // so SSR and hydration produce identical text. A few seconds of staleness is fine.
  const now = useState('render-now', () => Date.now())

  // Fixed site zone so server and client render the same text (see utils/datetime).
  const formatDate = (iso: string) => fmtDate(iso, locale.value)
  const formatDateTime = (iso: string) => fmtDateTime(iso, locale.value)
  const formatMonth = (m: number) => format(new Date(2000, m - 1, 1), en.value ? 'MMM' : 'M月', { locale: dfLocale.value })

  /** "3 hours ago" for recent dates, a full date otherwise. */
  const timeAgo = (iso: string) => {
    const date = new Date(iso)
    if (Math.abs(differenceInDays(now.value, date)) > 14) return formatDate(iso)
    // Clamp so content created after render never reads as 'in N seconds'.
    return formatDistanceStrict(date, Math.max(now.value, date.getTime()), { addSuffix: true, locale: dfLocale.value })
  }

  /** Compact activity time for dense lists: "5m", "3h", "2d", "Oct 20", "2025/10/20". */
  const shortAgo = (iso: string) => {
    const date = new Date(iso)
    const mins = Math.max(0, Math.floor((now.value - date.getTime()) / 60_000))
    if (mins < 1) return t('time.justNow')
    if (mins < 60) return t('time.minutes', { n: mins })
    if (mins < 60 * 24) return t('time.hours', { n: Math.floor(mins / 60) })
    if (mins < 60 * 24 * 7) return t('time.days', { n: Math.floor(mins / 1440) })
    // Calendar fields in the site zone, so the server and every visitor render the same text.
    const d = zonedParts(date)
    if (d.year === zonedParts(now.value).year) return fmtMonthDay(date, locale.value)
    return en.value ? `${fmtMonthShort(d.month, 'en')} ${d.year}` : `${d.year}/${d.month}/${d.day}`
  }

  /** Plain duration until a moment ("12 天" / "12 days"), for use inside other sentences. */
  const timeUntil = (iso: string) => formatDistanceStrict(new Date(iso), Math.min(now.value, new Date(iso).getTime()), { locale: dfLocale.value })

  /** "3 days left" / "Ended" */
  const timeLeft = (iso: string) => {
    if (new Date(iso).getTime() <= now.value) return t('time.ended')
    return t('time.left', { d: formatDistanceStrict(new Date(iso), now.value, { locale: dfLocale.value }) })
  }

  const compact = (n: number) =>
    new Intl.NumberFormat(en.value ? 'en' : 'zh-TW', { notation: n >= 10000 ? 'compact' : 'standard', maximumFractionDigits: 1 }).format(n)

  /** Species display name in the current UI language. */
  const speciesName = (s: Pick<SpeciesRef, 'commonName'> & { englishName?: string | null }) =>
    en.value ? s.englishName || s.commonName : s.commonName

  /** Display name; system accounts (e.g. the iNaturalist import) get a localised label. */
  const authorName = (a: Pick<Author, 'username' | 'system'>) => (a.system ? t('source.importAccount') : a.username)
  const licenseLabel = (l: PhotoLicense) => t(`license.${l}`)

  return { timeUntil, shortAgo, formatDate, formatDateTime, formatMonth, timeAgo, timeLeft, compact, speciesName, authorName, licenseLabel, isEn: en }
}
