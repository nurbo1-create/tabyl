// «Менің хабарландыруларым»: автордың барлық хабарландырулары және «Қайтарылды деп белгілеу».

import { useEffect, useRef, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { useApi } from '../api/ApiProvider'
import { ApiError } from '../api/errors'
import type { ListingSummary } from '../api/types'
import { PageHeader } from '../components/PageHeader'
import { Pagination } from '../components/Pagination'
import { EmptyState, ErrorState, LoadingGrid } from '../components/States'
import { useAuth } from '../features/auth/useAuth'
import { PhotoFrame } from '../features/listings/PhotoFrame'
import { StatusBadge, TypeBadge } from '../features/listings/TypeBadge'
import { useI18n } from '../i18n/useI18n'
import { formatDate } from '../lib/format'
import { useAsync } from '../lib/useAsync'
import emptyStyles from './CatalogPage.module.css'
import styles from './MyListingsPage.module.css'

// Бір беттегі хабарландырулар саны.
export const MY_LISTINGS_PAGE_SIZE = 20

/** URL-ден бет нөмірін оқиды; қате немесе жоқ болса, 1. */
function readPage(search: URLSearchParams) {
  const value = Number(search.get('page'))
  return Number.isInteger(value) && value > 0 ? value : 1
}

export function MyListingsPage() {
  const { t } = useI18n()
  const { listings } = useApi()
  const { user, sessionExpired } = useAuth()
  const [search] = useSearchParams()
  const page = readPage(search)
  // Жүктелгеннен кейін осы бетте өзгерген хабарландырулар (мәртебе PATCH жауаптары).
  const [updated, setUpdated] = useState<Record<string, ListingSummary>>({})
  const [notice, setNotice] = useState<string | null>(null)

  const { state, retry } = useAsync(`mine:${user?.id}:${page}`, (signal) =>
    listings.mine({ page, page_size: MY_LISTINGS_PAGE_SIZE }, signal),
  )

  const unauthorized = state.status === 'error' && state.error instanceof ApiError && state.error.status === 401
  useEffect(() => {
    // Сервердегі сессия аяқталды: RequireAuth адамды /login бетіне жібереді.
    if (unauthorized) sessionExpired()
  }, [unauthorized, sessionExpired])

  // Мәртебе өзгергенде тізімді қайта жүктемей, бір жолды жаңартамыз және хабарлама көрсетеміз.
  const onReturned = (listing: ListingSummary) => {
    setUpdated((prev) => ({ ...prev, [listing.id]: listing }))
    setNotice(t('myListings.returnedNotice', { title: listing.title }))
  }

  return (
    <>
      <PageHeader title={t('myListings.title')} lead={t('myListings.lead')} />

      <p className={styles.notice} role="status">
        {notice}
      </p>

      {state.status === 'loading' ? <LoadingGrid count={3} /> : null}

      {state.status === 'error' && !unauthorized ? <ErrorState error={state.error} onRetry={retry} /> : null}

      {state.status === 'success' && state.data.items.length === 0 ? (
        <EmptyState
          action={
            <Link to="/listings/new" className={emptyStyles.action}>
              {t('nav.newListing')}
            </Link>
          }
        >
          {t('myListings.empty')}
        </EmptyState>
      ) : null}

      {state.status === 'success' && state.data.items.length > 0 ? (
        <>
          <ul className={styles.list}>
            {state.data.items.map((item) => (
              <li key={item.id}>
                <MyListingRow
                  listing={updated[item.id] ?? item}
                  onReturned={onReturned}
                  onUnauthorized={sessionExpired}
                />
              </li>
            ))}
          </ul>
          <Pagination
            page={state.data.page}
            pages={Math.max(1, Math.ceil(state.data.total / state.data.page_size))}
            search={search}
          />
        </>
      ) : null}
    </>
  )
}

/** Бір хабарландыру жолы. «Қайтарылды» алдымен растауды сұрайды, кездейсоқ басудан сақтау үшін. */
function MyListingRow({
  listing,
  onReturned,
  onUnauthorized,
}: {
  listing: ListingSummary
  onReturned: (listing: ListingSummary) => void
  onUnauthorized: () => void
}) {
  const { t, locale } = useI18n()
  const { listings } = useApi()
  const [confirming, setConfirming] = useState(false)
  const [saving, setSaving] = useState(false)
  const [failed, setFailed] = useState(false)
  const confirmRef = useRef<HTMLButtonElement>(null)
  const startRef = useRef<HTMLButtonElement>(null)
  const returned = listing.status === 'RETURNED'
  const questionId = `return-question-${listing.id}`

  // Растау ашылғанда фокус «Иә» батырмасына көшеді (пернетақтамен ыңғайлы).
  useEffect(() => {
    if (confirming) confirmRef.current?.focus()
  }, [confirming])

  const cancel = () => {
    setConfirming(false)
    requestAnimationFrame(() => startRef.current?.focus())
  }

  // Растау: серверге PATCH /status жібереміз. Тек автор өзгерте алады, басқаға сервер 403 қайтарады.
  const confirm = async () => {
    setSaving(true)
    setFailed(false)
    try {
      const result = await listings.markReturned(listing.id)
      setConfirming(false)
      onReturned({ ...listing, status: result.status })
    } catch (error) {
      if (error instanceof ApiError && error.status === 401) {
        onUnauthorized()
        return
      }
      setFailed(true)
    } finally {
      setSaving(false)
    }
  }

  return (
    <article className={styles.row} data-status={listing.status}>
      <div className={styles.thumb}>
        <PhotoFrame src={listing.photo_url} alt={listing.title} category={listing.category} size="thumb" />
      </div>

      <div className={styles.body}>
        <div className={styles.meta}>
          <TypeBadge type={listing.type} />
          {returned ? <StatusBadge status={listing.status} /> : null}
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
          {returned ? (
            <>
              <span aria-hidden="true">·</span>
              <span>{t('myListings.returnedHint')}</span>
            </>
          ) : null}
        </p>
      </div>

      {!returned ? (
        <div className={styles.actions}>
          {confirming ? (
            <div className={styles.confirm} role="group" aria-labelledby={questionId}>
              <p id={questionId} className={styles.question}>
                {t('myListings.confirmQuestion')}
              </p>
              <div className={styles.confirmButtons}>
                <button
                  ref={confirmRef}
                  type="button"
                  className={styles.primary}
                  onClick={confirm}
                  disabled={saving}
                >
                  {t(saving ? 'myListings.saving' : 'myListings.confirm')}
                </button>
                <button type="button" className={styles.secondary} onClick={cancel} disabled={saving}>
                  {t('myListings.cancel')}
                </button>
              </div>
              {failed ? (
                <p className={styles.error} role="alert">
                  {t('myListings.error.status')}
                </p>
              ) : null}
            </div>
          ) : (
            <button
              ref={startRef}
              type="button"
              className={styles.secondary}
              onClick={() => setConfirming(true)}
              aria-label={`${t('myListings.markReturned')}: ${listing.title}`}
            >
              {t('myListings.markReturned')}
            </button>
          )}
        </div>
      ) : null}
    </article>
  )
}
