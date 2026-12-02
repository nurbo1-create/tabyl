import type { CSSProperties } from 'react'
import { Link } from 'react-router-dom'
import type { ListingSummary } from '../../api/types'
import { useI18n } from '../../i18n/useI18n'
import { formatDate } from '../../lib/format'
import { COLOR_SWATCH } from './colors'
import styles from './ListingCard.module.css'
import { PhotoFrame } from './PhotoFrame'
import { TypeBadge } from './TypeBadge'

/** Каталогтағы хабарландыру карточкасы: фото, түр, санат, түс, атау (толық бетке сілтеме), қала және күн. */
export function ListingCard({ listing }: { listing: ListingSummary }) {
  const { t, locale } = useI18n()
  return (
    <article className={styles.card}>
      <PhotoFrame src={listing.photo_url} alt={listing.title} category={listing.category} />
      <div className={styles.body}>
        <div className={styles.meta}>
          <TypeBadge type={listing.type} />
          <span>{t(`category.${listing.category}`)}</span>
          {listing.color ? (
            <span className={styles.color}>
              <i
                className={styles.dot}
                style={{ '--swatch': COLOR_SWATCH[listing.color] } as CSSProperties}
                aria-hidden="true"
              />
              {t(`color.${listing.color}`)}
            </span>
          ) : null}
        </div>
        <h2 className={styles.title}>
          <Link to={`/listings/${listing.id}`} className={styles.link}>
            {listing.title}
          </Link>
        </h2>
        <p className={styles.footer}>
          <span>{listing.city}</span>
          <span aria-hidden="true">·</span>
          {/* Оқиға күні болса, соны көрсетеміз: іздеуші үшін ол жариялау күнінен маңыздырақ. */}
          <time dateTime={listing.event_date ?? listing.created_at}>
            {formatDate(listing.event_date ?? listing.created_at, locale)}
          </time>
        </p>
      </div>
    </article>
  )
}
