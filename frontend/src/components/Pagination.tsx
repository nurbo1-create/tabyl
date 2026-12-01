import { Link } from 'react-router-dom'
import { useI18n } from '../i18n/useI18n'
import styles from './Pagination.module.css'

/** Prev/next pagination that keeps the rest of the query string (filters, FE-04). */
export function Pagination({
  page,
  pages,
  search,
}: {
  page: number
  pages: number
  search: URLSearchParams
}) {
  const { t } = useI18n()
  if (pages <= 1) return null

  const hrefFor = (target: number) => {
    const next = new URLSearchParams(search)
    if (target <= 1) next.delete('page')
    else next.set('page', String(target))
    const query = next.toString()
    return query ? `?${query}` : '?'
  }

  return (
    <nav className={styles.pagination} aria-label={t('pagination.label')}>
      {page > 1 ? (
        <Link className={styles.button} to={hrefFor(page - 1)} rel="prev">
          {t('pagination.prev')}
        </Link>
      ) : (
        <span className={styles.button} aria-disabled="true">
          {t('pagination.prev')}
        </span>
      )}
      <span className={styles.status} aria-live="polite">
        {t('pagination.status', { page, pages })}
      </span>
      {page < pages ? (
        <Link className={styles.button} to={hrefFor(page + 1)} rel="next">
          {t('pagination.next')}
        </Link>
      ) : (
        <span className={styles.button} aria-disabled="true">
          {t('pagination.next')}
        </span>
      )}
    </nav>
  )
}
