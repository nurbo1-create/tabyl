import type { Category } from '../../api/types'
import { useI18n } from '../../i18n/useI18n'
import styles from './PhotoFrame.module.css'

/** The listing photo, or a calm placeholder with the category when there is none. */
export function PhotoFrame({
  src,
  alt,
  category,
  size = 'card',
}: {
  src: string | null
  alt: string
  category: Category
  size?: 'card' | 'large' | 'thumb'
}) {
  const { t } = useI18n()
  return (
    <div className={styles.frame} data-size={size}>
      {src ? (
        <img className={styles.image} src={src} alt={alt} loading="lazy" decoding="async" />
      ) : (
        <div className={styles.placeholder}>
          {size === 'thumb' ? null : (
            <span className={styles.placeholderCategory}>{t(`category.${category}`)}</span>
          )}
          {size === 'large' ? <span>{t('details.noPhoto')}</span> : null}
        </div>
      )}
    </div>
  )
}
