import type { Locale } from '../i18n/I18nProvider'

// Ай атаулары өзіміздікі: кейбір браузерлерде қазақ тілінің CLDR деректері жоқ, сонда
// Intl "2026 M11 30" деп шығарады. Бұл кестелер барлық жерде бірдей нәтиже береді.
const MONTHS: Record<Locale, readonly string[]> = {
  kk: ['қаңтар', 'ақпан', 'наурыз', 'сәуір', 'мамыр', 'маусым', 'шілде', 'тамыз', 'қыркүйек', 'қазан', 'қараша', 'желтоқсан'],
  ru: ['января', 'февраля', 'марта', 'апреля', 'мая', 'июня', 'июля', 'августа', 'сентября', 'октября', 'ноября', 'декабря'],
}

// Қазақстан 2024 жылғы наурыздан бері бір уақыт белдеуін (UTC+5) қолданады.
const KZ_OFFSET_MS = 5 * 3_600_000

/** "2026 ж. 30 қараша" / "30 ноября 2026". Тек күннен тұратын мән (уақытсыз) ығыстырылмайды. */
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
