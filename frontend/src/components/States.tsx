// Жүктеу, қате және бос тізім күйлеріне арналған ортақ компоненттер.

import type { ReactNode } from 'react'
import { ApiError } from '../api/errors'
import { useI18n } from '../i18n/useI18n'
import styles from './States.module.css'

/** Қате хабарламасы және «Қайталау» батырмасы; желі қатесі бөлек мәтінмен көрсетіледі. */
export function ErrorState({ error, onRetry }: { error: unknown; onRetry: () => void }) {
  const { t } = useI18n()
  const isNetwork = error instanceof ApiError && error.isNetwork
  return (
    <div className={styles.box} role="alert">
      <p>{t(isNetwork ? 'state.errorNetwork' : 'state.error')}</p>
      <button type="button" className={styles.retry} onClick={onRetry}>
        {t('state.retry')}
      </button>
    </div>
  )
}

/** Бос тізім: мәтін және қалауынша әрекет батырмасы. */
export function EmptyState({ children, action }: { children: ReactNode; action?: ReactNode }) {
  return (
    <div className={styles.box}>
      <p>{children}</p>
      {action}
    </div>
  )
}

/** Жүктелу кезіндегі сұр карточкалар (skeleton). */
export function LoadingGrid({ count = 6 }: { count?: number }) {
  const { t } = useI18n()
  return (
    <div className={styles.loading} role="status" aria-live="polite">
      <span className="visually-hidden">{t('state.loading')}</span>
      {Array.from({ length: count }, (_, index) => (
        <div key={index} className={styles.skeleton} aria-hidden="true">
          <div className={styles.skeletonPhoto} />
          <div className={styles.skeletonLine} />
          <div className={styles.skeletonLineShort} />
        </div>
      ))}
    </div>
  )
}
