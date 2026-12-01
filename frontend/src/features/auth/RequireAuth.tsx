import { Navigate, Outlet, useLocation } from 'react-router-dom'
import { useI18n } from '../../i18n/useI18n'
import type { FromState } from './returnPath'
import { useAuth } from './useAuth'

/** Ішкі маршруттарды қорғайды: қонақ /login бетіне жіберіледі, кіргеннен кейін кері қайтарылады. */
export function RequireAuth() {
  const auth = useAuth()
  const { t } = useI18n()
  const location = useLocation()

  // Сервер жауап бергенше «тексерілуде» хабарламасы көрсетіледі.
  if (auth.status === 'loading') {
    return (
      <p role="status" aria-live="polite">
        {t('auth.checking')}
      </p>
    )
  }
  if (auth.status === 'anonymous') {
    // Қорғалған бетте шыққанда кіру формасына емес, каталогқа өтеміз.
    if (auth.signedOut) return <Navigate to="/" replace />
    // Қайтатын мекенжайды router state-ке жазамыз.
    const state: FromState = { from: `${location.pathname}${location.search}` }
    return <Navigate to="/login" replace state={state} />
  }
  return <Outlet />
}
