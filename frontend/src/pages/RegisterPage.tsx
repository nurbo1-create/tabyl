// Тіркелу беті: аккаунт жасайды да, бірден сол email мен құпиясөз арқылы кіреді.

import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom'
import { PageHeader } from '../components/PageHeader'
import { AuthForm } from '../features/auth/AuthForm'
import { safeReturnPath } from '../features/auth/returnPath'
import { useAuth } from '../features/auth/useAuth'
import { useI18n } from '../i18n/useI18n'

export function RegisterPage() {
  const { t } = useI18n()
  const { status, register, login } = useAuth()
  const location = useLocation()
  const navigate = useNavigate()
  const returnTo = safeReturnPath(location.state)

  // Кіріп қойған пайдаланушыны бірден қайту мекенжайына жібереміз.
  if (status === 'authenticated') return <Navigate to={returnTo} replace />

  return (
    <>
      <PageHeader title={t('register.title')} lead={t('register.lead')} />
      <AuthForm
        mode="register"
        onSubmit={async ({ display_name, email, password }) => {
          await register({ display_name, email, password })
          try {
            await login({ email, password })
          } catch {
            // Аккаунт жасалды, бірақ кіру сәтсіз: адам кіру бетінде қолмен кіреді.
            navigate('/login', { replace: true, state: location.state })
          }
        }}
        footer={
          <>
            {t('register.haveAccount')}{' '}
            <Link to="/login" state={location.state}>
              {t('register.toLogin')}
            </Link>
          </>
        }
      />
    </>
  )
}
