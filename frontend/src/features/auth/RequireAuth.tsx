import { Navigate, Outlet, useLocation } from 'react-router-dom'
import { useI18n } from '../../i18n/useI18n'
import type { FromState } from './returnPath'
import { useAuth } from './useAuth'

/** Protects child routes: anonymous visitors are sent to /login and brought back afterwards. */
export function RequireAuth() {
  const auth = useAuth()
  const { t } = useI18n()
  const location = useLocation()

  if (auth.status === 'loading') {
    return (
      <p role="status" aria-live="polite">
        {t('auth.checking')}
      </p>
    )
  }
  if (auth.status === 'anonymous') {
    // Logging out on a protected page goes to the catalog, not to the login form.
    if (auth.signedOut) return <Navigate to="/" replace />
    const state: FromState = { from: `${location.pathname}${location.search}` }
    return <Navigate to="/login" replace state={state} />
  }
  return <Outlet />
}
