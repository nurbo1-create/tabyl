import { use } from 'react'
import { I18nContext } from './I18nProvider'
import type { I18nContextValue } from './I18nProvider'

/** Ағымдағы тіл мен t() функциясын алу; тек I18nProvider ішінде жұмыс істейді. */
export function useI18n(): I18nContextValue {
  const context = use(I18nContext)
  if (!context) throw new Error('useI18n must be used inside <I18nProvider>')
  return context
}
