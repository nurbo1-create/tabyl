// Кіру және тіркелу формасының браузердегі тексерулері мен қате хабарламалары.

import { ApiError } from '../../api/errors'
import type { MessageKey } from '../../i18n/kk'

export interface AuthFormValues {
  display_name: string
  email: string
  password: string
}

export type AuthField = keyof AuthFormValues
export type AuthFormErrors = Partial<Record<AuthField, MessageKey>>

// Шектеулер backend келісімшартымен бірдей.
export const PASSWORD_MIN = 8
export const PASSWORD_MAX = 128
export const NAME_MIN = 2
export const NAME_MAX = 50

// Әдейі жеңіл тексеру: email дұрыстығын түпкілікті backend шешеді.
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

/** Өрістерді тексеріп, әр қате өріске хабарлама кілтін қайтарады. Бос объект: қате жоқ. */
export function validateAuthForm(values: AuthFormValues, mode: 'login' | 'register'): AuthFormErrors {
  const errors: AuthFormErrors = {}
  const email = values.email.trim()

  if (mode === 'register') {
    const name = values.display_name.trim()
    if (!name) errors.display_name = 'form.error.required'
    else if (name.length < NAME_MIN || name.length > NAME_MAX) errors.display_name = 'auth.error.nameLength'
  }

  if (!email) errors.email = 'form.error.required'
  else if (!EMAIL_PATTERN.test(email)) errors.email = 'auth.error.emailFormat'

  if (!values.password) errors.password = 'form.error.required'
  else if (mode === 'register' && (values.password.length < PASSWORD_MIN || values.password.length > PASSWORD_MAX)) {
    errors.password = 'auth.error.passwordLength'
  }

  return errors
}

/** Auth API қатесін хабарламаға айналдырады. Сервердің шикі мәтіні ешқашан көрсетілмейді. */
export function authErrorMessage(error: unknown, mode: 'login' | 'register'): MessageKey {
  if (!(error instanceof ApiError)) return 'auth.error.server'
  if (error.isNetwork) return 'auth.error.network'
  // 429: кіру әрекеттері тым көп (сервердегі лимит).
  if (error.status === 429) return 'auth.error.tooMany'
  if (mode === 'login' && (error.status === 401 || error.status === 400)) return 'auth.error.invalidCredentials'
  if (mode === 'register' && error.status === 409) return 'auth.error.emailTaken'
  return 'auth.error.server'
}
