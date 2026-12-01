import { createContext, useCallback, useEffect, useMemo, useState } from 'react'
import type { ReactNode } from 'react'
import { kk } from './kk'
import type { MessageKey, Messages } from './kk'
import { ru } from './ru'

export const LOCALES = ['kk', 'ru'] as const
export type Locale = (typeof LOCALES)[number]

const dictionaries: Record<Locale, Messages> = { kk, ru }
const STORAGE_KEY = 'tabyl.locale'

function isLocale(value: unknown): value is Locale {
  return typeof value === 'string' && (LOCALES as readonly string[]).includes(value)
}

// Storage can be unavailable (private mode, blocked site data): never let it break the UI.
function readStoredLocale(): Locale | null {
  try {
    const value = window.localStorage.getItem(STORAGE_KEY)
    return isLocale(value) ? value : null
  } catch {
    return null
  }
}

function storeLocale(locale: Locale) {
  try {
    window.localStorage.setItem(STORAGE_KEY, locale)
  } catch {
    // ignore
  }
}

export interface I18nContextValue {
  locale: Locale
  setLocale: (locale: Locale) => void
  /** Translates a key; `{name}` placeholders are replaced from `vars`. */
  t: (key: MessageKey, vars?: Record<string, string | number>) => string
}

function interpolate(template: string, vars?: Record<string, string | number>) {
  if (!vars) return template
  return template.replace(/\{(\w+)\}/g, (match, name: string) =>
    name in vars ? String(vars[name]) : match,
  )
}

export const I18nContext = createContext<I18nContextValue | null>(null)

export function I18nProvider({
  children,
  initialLocale,
}: {
  children: ReactNode
  initialLocale?: Locale
}) {
  const [locale, setLocaleState] = useState<Locale>(
    () => initialLocale ?? readStoredLocale() ?? 'kk',
  )

  useEffect(() => {
    document.documentElement.lang = locale
  }, [locale])

  const setLocale = useCallback((next: Locale) => {
    setLocaleState(next)
    storeLocale(next)
  }, [])

  const value = useMemo<I18nContextValue>(() => {
    const dictionary = dictionaries[locale]
    return {
      locale,
      setLocale,
      t: (key, vars) => interpolate(dictionary[key], vars),
    }
  }, [locale, setLocale])

  return <I18nContext value={value}>{children}</I18nContext>
}
