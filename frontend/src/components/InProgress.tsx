import { useI18n } from '../i18n/useI18n'
import styles from './InProgress.module.css'

/** Marks a page whose content is not built yet, so nobody mistakes it for a working feature. */
export function InProgress({ task }: { task: string }) {
  const { t } = useI18n()
  return (
    <p className={styles.note} role="status">
      <span className={styles.badge}>{task}</span>
      {t('page.inProgress')}
    </p>
  )
}
