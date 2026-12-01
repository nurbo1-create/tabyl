import { LOCALES } from '../i18n/I18nProvider'
import { useI18n } from '../i18n/useI18n'
import styles from './LanguageSwitch.module.css'

const LABELS = { kk: 'Қаз', ru: 'Рус' } as const
const FULL_NAMES = { kk: 'Қазақша', ru: 'Русский' } as const

/** Тақырыптағы «Қаз / Рус» ауыстырғышы. aria-pressed қазір қай тіл таңдалғанын көрсетеді. */
export function LanguageSwitch() {
  const { locale, setLocale, t } = useI18n()

  return (
    <div className={styles.switch} role="group" aria-label={t('lang.label')}>
      {LOCALES.map((code) => (
        <button
          key={code}
          type="button"
          lang={code}
          className={styles.option}
          aria-pressed={locale === code}
          aria-label={FULL_NAMES[code]}
          onClick={() => setLocale(code)}
        >
          {LABELS[code]}
        </button>
      ))}
    </div>
  )
}
