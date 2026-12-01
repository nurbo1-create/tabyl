import type { ListingStatus, ListingType } from '../../api/types'
import { useI18n } from '../../i18n/useI18n'
import styles from './TypeBadge.module.css'

export function TypeBadge({ type }: { type: ListingType }) {
  const { t } = useI18n()
  return (
    <span className={styles.badge} data-tone={type === 'LOST' ? 'lost' : 'found'}>
      {t(`type.${type}`)}
    </span>
  )
}

export function StatusBadge({ status }: { status: ListingStatus }) {
  const { t } = useI18n()
  return (
    <span className={styles.badge} data-tone={status === 'RETURNED' ? 'returned' : 'info'}>
      {t(`status.${status}`)}
    </span>
  )
}
