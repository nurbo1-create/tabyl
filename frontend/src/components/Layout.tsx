import { useEffect, useState } from 'react'
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom'
import { useApi } from '../api/ApiProvider'
import { useI18n } from '../i18n/useI18n'
import { LanguageSwitch } from './LanguageSwitch'
import styles from './Layout.module.css'

const navClass = ({ isActive }: { isActive: boolean }) =>
  isActive ? `${styles.navLink} ${styles.navLinkActive}` : styles.navLink

export function Layout() {
  const { t } = useI18n()
  const { isMock } = useApi()
  const { pathname } = useLocation()
  const [menuOpen, setMenuOpen] = useState(false)

  // Close the mobile menu after every navigation.
  useEffect(() => {
    setMenuOpen(false)
  }, [pathname])

  return (
    <div className={styles.shell}>
      <a className={styles.skipLink} href="#main">
        {t('a11y.skipToContent')}
      </a>

      {isMock ? (
        <p className={styles.mockBanner} role="note">
          {t('mock.banner')}
        </p>
      ) : null}

      <header className={styles.header}>
        <div className={styles.headerInner}>
          <Link to="/" className={styles.brand}>
            <span className={styles.brandMark} aria-hidden="true" />
            <span className={styles.brandName}>{t('app.name')}</span>
          </Link>

          <button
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
              <NavLink to="/login" className={navClass}>
                {t('nav.login')}
              </NavLink>
              <Link to="/listings/new" className={styles.primaryAction}>
                {t('nav.newListing')}
              </Link>
            </div>
          </div>
        </div>
      </header>

      <main id="main" className={styles.main} tabIndex={-1}>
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
