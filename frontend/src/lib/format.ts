import type { Locale } from '../i18n/I18nProvider'

// Own month names: some browsers ship without Kazakh CLDR data and Intl then
// prints "2026 M11 30". These tables give the same result everywhere.
const MONTHS: Record<Locale, readonly string[]> = {
  kk: ['қаңтар', 'ақпан', 'наурыз', 'сәуір', 'мамыр', 'маусым', 'шілде', 'тамыз', 'қыркүйек', 'қазан', 'қараша', 'желтоқсан'],
  ru: ['января', 'февраля', 'марта', 'апреля', 'мая', 'июня', 'июля', 'августа', 'сентября', 'октября', 'ноября', 'декабря'],
}

// Kazakhstan uses one time zone (UTC+5) since March 2024.
const KZ_OFFSET_MS = 5 * 3_600_000

/** "30 қараша 2026 ж." / "30 ноября 2026". Date-only values are not shifted. */
export function formatDate(value: string, locale: Locale): string {
  const dateOnly = /^\d{4}-\d{2}-\d{2}$/.test(value)
  const time = Date.parse(dateOnly ? `${value}T00:00:00Z` : value)
  if (Number.isNaN(time)) return value
  const date = new Date(dateOnly ? time : time + KZ_OFFSET_MS)
  const day = date.getUTCDate()
  const month = MONTHS[locale][date.getUTCMonth()]
  const year = date.getUTCFullYear()
  return locale === 'kk' ? `${year} ж. ${day} ${month}` : `${day} ${month} ${year}`
}
