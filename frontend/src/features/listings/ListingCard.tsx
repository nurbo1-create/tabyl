import { Link } from 'react-router-dom'
import type { ListingSummary } from '../../api/types'
import { useI18n } from '../../i18n/useI18n'
import { formatDate } from '../../lib/format'
import styles from './ListingCard.module.css'
import { PhotoFrame } from './PhotoFrame'
import { TypeBadge } from './TypeBadge'

/** Каталогтағы хабарландыру карточкасы: фото, түр, санат, атау (толық бетке сілтеме), қала және күн. */
export function ListingCard({ listing }: { listing: ListingSummary }) {
  const { t, locale } = useI18n()
  return (
    <article className={styles.card}>
      <PhotoFrame src={listing.photo_url} alt={listing.title} category={listing.category} />
      <div className={styles.body}>
        <div className={styles.meta}>
          <TypeBadge type={listing.type} />
          <span>{t(`category.${listing.category}`)}</span>
        </div>
        <h2 className={styles.title}>
          <Link to={`/listings/${listing.id}`} className={styles.link}>
            {listing.title}
          </Link>
        </h2>
        <p className={styles.footer}>
          <span>{listing.city}</span>
          <span aria-hidden="true">·</span>
          <time dateTime={listing.created_at}>{formatDate(listing.created_at, locale)}</time>
        </p>
      </div>
    </article>
  )
}
