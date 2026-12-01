import { useEffect, useRef, useState } from 'react'
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { useApi } from '../api/ApiProvider'
import { useAuth } from '../features/auth/useAuth'
import { useI18n } from '../i18n/useI18n'
import { LanguageSwitch } from './LanguageSwitch'
import styles from './Layout.module.css'

const navClass = ({ isActive }: { isActive: boolean }) =>
  isActive ? `${styles.navLink} ${styles.navLinkActive}` : styles.navLink

/** Барлық беттерге ортақ қаңқа: тақырып, мәзір, тіл ауыстырғыш, кіру/шығу, негізгі бөлік және төменгі бөлік. */
export function Layout() {
  const { t } = useI18n()
  const { isMock } = useApi()
  const { pathname } = useLocation()
  const [menuOpen, setMenuOpen] = useState(false)
  const auth = useAuth()
  const navigate = useNavigate()
  const [loggingOut, setLoggingOut] = useState(false)
  const [logoutFailed, setLogoutFailed] = useState(false)

  // Шығу: сервердегі сессияны жабамыз да, каталогқа ораламыз.
  const logout = async () => {
    setLoggingOut(true)
    setLogoutFailed(false)
    try {
      await auth.logout()
      navigate('/')
    } catch {
      setLogoutFailed(true)
    } finally {
      setLoggingOut(false)
    }
  }

  const mainRef = useRef<HTMLElement>(null)
  const menuButtonRef = useRef<HTMLButtonElement>(null)
  const firstRender = useRef(true)

  // Әр навигациядан кейін мобильді мәзірді жабамыз, ал пернетақта мен экран оқу құралдарының
  // фокусын жаңа бетке көшіреміз (толық бет жүктелгендегідей).
  useEffect(() => {
    setMenuOpen(false)
    if (firstRender.current) {
      firstRender.current = false
      return
    }
    mainRef.current?.focus({ preventScroll: true })
    window.scrollTo?.(0, 0)
  }, [pathname])

  // Escape ашық мобильді мәзірді жабады және фокусты мәзір батырмасына қайтарады.
  useEffect(() => {
    if (!menuOpen) return
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return
      setMenuOpen(false)
      menuButtonRef.current?.focus()
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [menuOpen])

  return (
    <div className={styles.shell}>
      {/* «Мазмұнға өту» сілтемесі: пернетақтамен мәзірді өткізіп жіберуге болады. */}
      <a className={styles.skipLink} href="#main">
        {t('a11y.skipToContent')}
      </a>

      {/* Синтетикалық деректер режимінде ескерту жолағы. */}
      {isMock ? (
        <p className={styles.mockBanner} role="note">
          {t('mock.banner')}
        </p>
      ) : null}

      <header className={styles.header}>
        <div className={styles.headerInner}>
          <Link to="/" className={styles.brand}>
            {/* public/favicon.svg-дегі лупа: тақырып пен қойынды белгісі бірдей болсын. */}
            <svg className={styles.brandMark} viewBox="0 0 32 32" aria-hidden="true" focusable="false">
              <rect width="32" height="32" rx="7" className={styles.brandMarkBg} />
              <g className={styles.brandMarkFg} fill="none" strokeWidth="2.6" strokeLinecap="round">
                <circle cx="14" cy="14" r="6.5" />
                <path d="M19 19l5.5 5.5" />
              </g>
            </svg>
            <span className={styles.brandName}>{t('app.name')}</span>
          </Link>

          <button
            ref={menuButtonRef}
            type="button"
            className={styles.menuButton}
            aria-expanded={menuOpen}
            aria-controls="primary-navigation"
            onClick={() => setMenuOpen((open) => !open)}
          >
            {t('nav.menu')}
          </button>

          <div
            id="primary-navigation"
            className={styles.navPanel}
            data-open={menuOpen}
          >
            <nav aria-label={t('nav.label')}>
              <ul className={styles.navList}>
                <li>
                  <NavLink to="/" end className={navClass}>
                    {t('nav.catalog')}
                  </NavLink>
                </li>
                <li>
                  <NavLink to="/my-listings" className={navClass}>
                    {t('nav.myListings')}
                  </NavLink>
                </li>
              </ul>
            </nav>

            <div className={styles.actions}>
              <LanguageSwitch />
              {auth.status === 'authenticated' ? (
                <div className={styles.account}>
                  <span className={styles.userName} title={auth.user.display_name}>
                    {t('auth.signedInAs', { name: auth.user.display_name })}
                  </span>
                  <button
                    type="button"
                    className={styles.logout}
                    onClick={logout}
                    disabled={loggingOut}
                  >
                    {t(loggingOut ? 'auth.loggingOut' : 'auth.logout')}
                  </button>
                </div>
              ) : null}
              {auth.status === 'anonymous' ? (
                <NavLink to="/login" className={navClass}>
                  {t('nav.login')}
                </NavLink>
              ) : null}
              <Link to="/listings/new" className={styles.primaryAction}>
                {t('nav.newListing')}
              </Link>
            </div>
          </div>
        </div>
      </header>

      {logoutFailed ? (
        <p className={styles.logoutError} role="alert">
          {t('auth.error.logout')}
        </p>
      ) : null}

      <main ref={mainRef} id="main" className={styles.main} tabIndex={-1}>
        <Outlet />
      </main>

      <footer className={styles.footer}>
        <div className={styles.footerInner}>
          <span>{t('footer.note')}</span>
        </div>
      </footer>
    </div>
  )
}
