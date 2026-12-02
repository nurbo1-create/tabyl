// Хабарландырудың толық беті: фото, сипаттама, деректер және (автор рұқсат етсе) байланыс.

import type { CSSProperties } from 'react'
import { Link, useLocation, useParams } from 'react-router-dom'
import { useApi } from '../api/ApiProvider'
import { ApiError } from '../api/errors'
import type { ListingDetails } from '../api/types'
import { PageHeader } from '../components/PageHeader'
import { ErrorState } from '../components/States'
import { COLOR_SWATCH } from '../features/listings/colors'
import { contactHref } from '../features/listings/contactHref'
import type { FromState } from '../features/auth/returnPath'
import { useAuth } from '../features/auth/useAuth'
import { MatchesSection } from '../features/listings/MatchesSection'
import { PhotoFrame } from '../features/listings/PhotoFrame'
import { StatusBadge, TypeBadge } from '../features/listings/TypeBadge'
import { useI18n } from '../i18n/useI18n'
import { formatDate } from '../lib/format'
import { useAsync } from '../lib/useAsync'
import { useDocumentTitle } from '../lib/useDocumentTitle'
import styles from './ListingDetailsPage.module.css'
import type { CreatedState } from './NewListingPage'

export function ListingDetailsPage() {
  const { t } = useI18n()
  const { listings } = useApi()
  const { id = '' } = useParams()
  // Кіру күйі кілтте: кірген соң бет қайта жүктеліп, байланыс келеді (R-D01).
  const { status: authStatus } = useAuth()
  const { state, retry } = useAsync(`listing:${id}:${authStatus}`, (signal) =>
    listings.get(id, signal),
  )
  // Жаңа хабарландыру жасалғаннан кейін осында келсек, «жарияланды» хабарламасын көрсетеміз.
  const navState = useLocation().state as Partial<CreatedState> | null
  const created = navState?.created ? navState : null
  const notFound = state.status === 'error' && state.error instanceof ApiError && state.error.isNotFound
  useDocumentTitle(
    state.status === 'success' ? state.data.title : t(notFound ? 'details.notFound' : 'details.title'),
  )

  return (
    <>
      <Link to="/" className={styles.back}>
        <span aria-hidden="true">←</span> {t('details.back')}
      </Link>

      {created && state.status === 'success' ? (
        <p className={styles.notice} role="status" data-tone={created.photoFailed ? 'warning' : 'success'}>
          {t(
            created.updated
              ? created.photoFailed
                ? 'details.updatedPhotoFailed'
                : 'details.updated'
              : created.photoFailed
                ? 'details.photoFailed'
                : 'details.created',
          )}
        </p>
      ) : null}

      {state.status === 'loading' ? (
        <p role="status" className={styles.loading}>
          {t('state.loading')}
        </p>
      ) : null}

      {state.status === 'error' && state.error instanceof ApiError && state.error.isNotFound ? (
        <PageHeader title={t('details.notFound')} lead={t('details.notFoundLead')} />
      ) : null}

      {state.status === 'error' && !(state.error instanceof ApiError && state.error.isNotFound) ? (
        <ErrorState error={state.error} onRetry={retry} />
      ) : null}

      {state.status === 'success' ? <Details listing={state.data} /> : null}

      {/* Smart Matching: тек белсенді хабарландыру үшін. */}
      {state.status === 'success' && state.data.status === 'ACTIVE' ? (
        <MatchesSection listingId={state.data.id} />
      ) : null}
    </>
  )
}

/** Хабарландыру деректері: фото, түр, атау, сипаттама, санат, қала, күндер және байланыс. */
function Details({ listing }: { listing: ListingDetails }) {
  const { t, locale } = useI18n()
  const { status: authStatus } = useAuth()
  const location = useLocation()
  // R-D01: қонаққа сервер байланысты мүлде жібермейді, сондықтан кіруді ұсынамыз.
  const guest = authStatus === 'anonymous'
  const returnTo: FromState = { from: `${location.pathname}${location.search}` }
  // Байланыс тек автор келісім берсе ғана келеді (екі өріс те бар болуы керек).
  const hasContact = Boolean(listing.contact_method && listing.contact_value)

  return (
    <article className={styles.layout}>
      <div className={styles.media}>
        <PhotoFrame
          src={listing.photo_url}
          alt={listing.title}
          category={listing.category}
          size="large"
        />
      </div>

      <div className={styles.content}>
        <div className={styles.badges}>
          <TypeBadge type={listing.type} />
          {listing.status !== 'ACTIVE' ? <StatusBadge status={listing.status} /> : null}
        </div>

        <h1 className={styles.title}>{listing.title}</h1>
        <p className={styles.description}>{listing.description}</p>

        <dl className={styles.facts}>
          <div>
            <dt>{t('details.category')}</dt>
            <dd>{t(`category.${listing.category}`)}</dd>
          </div>
          {listing.color ? (
            <div>
              <dt>{t('details.color')}</dt>
              <dd className={styles.color}>
                <i
                  className={styles.dot}
                  style={{ '--swatch': COLOR_SWATCH[listing.color] } as CSSProperties}
                  aria-hidden="true"
                />
                {t(`color.${listing.color}`)}
              </dd>
            </div>
          ) : null}
          <div>
            <dt>{t('details.city')}</dt>
            <dd>{listing.city}</dd>
          </div>
          {listing.approximate_location ? (
            <div>
              <dt>{t('details.place')}</dt>
              <dd>{listing.approximate_location}</dd>
            </div>
          ) : null}
          {listing.event_date ? (
            <div>
              <dt>{t('details.eventDate')}</dt>
              <dd>
                <time dateTime={listing.event_date}>
                  {formatDate(listing.event_date, locale)}
                </time>
              </dd>
            </div>
          ) : null}
          <div>
            <dt>{t('details.posted')}</dt>
            <dd>
              <time dateTime={listing.created_at}>
                {formatDate(listing.created_at, locale)}
              </time>
            </dd>
          </div>
        </dl>

        <section className={styles.contact} aria-labelledby="contact-heading">
          <h2 id="contact-heading" className={styles.contactHeading}>
            {t('details.contact')}
          </h2>
          {hasContact && listing.contact_method && listing.contact_value ? (
            <ContactLine method={listing.contact_method} value={listing.contact_value} />
          ) : guest ? (
            <p className={styles.muted}>
              <Link to="/login" state={returnTo}>
                {t('details.signInForContact')}
              </Link>
            </p>
          ) : (
            <p className={styles.muted}>{t('details.noContact')}</p>
          )}
        </section>
      </div>
    </article>
  )
}

/** Байланыс жолы: мән қатаң тексеруден өтсе ғана сілтеме болады (contactHref). */
function ContactLine({
  method,
  value,
}: {
  method: NonNullable<ListingDetails['contact_method']>
  value: string
}) {
  const { t } = useI18n()
  const href = contactHref(method, value)
  return (
    <>
      <p className={styles.contactLine}>
        <span className={styles.muted}>{t(`contact.${method}`)}</span>
        {href ? (
          <a
            className={styles.contactValue}
            href={href}
            {...(method === 'TELEGRAM' ? { target: '_blank', rel: 'noopener noreferrer' } : {})}
          >
            {value}
          </a>
        ) : (
          <span className={styles.contactValue}>{value}</span>
        )}
      </p>
      <p className={styles.note}>{t('details.contactNote')}</p>
    </>
  )
}
