// Кіру беті. Кіргеннен кейін пайдаланушы бұрын ашқысы келген бетке оралады.

import { Link, Navigate, useLocation } from 'react-router-dom'
import { useApi } from '../api/ApiProvider'
import { PageHeader } from '../components/PageHeader'
import { AuthForm } from '../features/auth/AuthForm'
import styles from '../features/auth/AuthForm.module.css'
import { safeReturnPath } from '../features/auth/returnPath'
import type { FromState } from '../features/auth/returnPath'
import { useAuth } from '../features/auth/useAuth'
import { useI18n } from '../i18n/useI18n'

export function LoginPage() {
  const { t } = useI18n()
  const { isMock, demoAccount } = useApi()
  const { status, login } = useAuth()
  const location = useLocation()
  const returnTo = safeReturnPath(location.state)
  const redirected = Boolean((location.state as FromState | null)?.from)

  // Кіріп қойған пайдаланушыны бірден қайту мекенжайына жібереміз.
  if (status === 'authenticated') return <Navigate to={returnTo} replace />

  return (
    <>
      <PageHeader title={t('login.title')} lead={t('login.lead')} />
      {redirected ? (
        <p className={styles.notice} role="status">
          {t('login.required')}
        </p>
      ) : null}
      {/* Тек mock режимінде синтетикалық демо аккаунт көрсетіледі. */}
      {isMock && demoAccount ? (
        <p className={styles.demo}>{t('login.demoHint', demoAccount)}</p>
      ) : null}
      <AuthForm
        mode="login"
        onSubmit={async ({ email, password }) => {
          await login({ email, password })
        }}
        footer={
          <>
            {t('login.noAccount')}{' '}
            <Link to="/register" state={location.state}>
              {t('login.toRegister')}
            </Link>
          </>
        }
      />
    </>
  )
}
