// Хабарландыруды өңдеу беті (FR-16, #40): бар деректерді жүктеп, жаңа хабарландыру формасын толтырады.

import { Link, useParams } from 'react-router-dom'
import { useApi } from '../api/ApiProvider'
import { ApiError } from '../api/errors'
import { PageHeader } from '../components/PageHeader'
import { ErrorState, LoadingGrid } from '../components/States'
import { fromListing } from '../features/listings/listingForm'
import { useI18n } from '../i18n/useI18n'
import { useAsync } from '../lib/useAsync'
import { useDocumentTitle } from '../lib/useDocumentTitle'
import { NewListingPage } from './NewListingPage'

export function EditListingPage() {
  const { t } = useI18n()
  const { listings } = useApi()
  const { id = '' } = useParams()
  // Автор кірген, сондықтан сервер байланысты да қайтарады — форма толық толады.
  const { state, retry } = useAsync(`edit:${id}`, (signal) => listings.get(id, signal))
  useDocumentTitle(t('editListing.title'))

  if (state.status === 'loading') return <LoadingGrid count={1} />
  if (state.status === 'error') {
    const notFound = state.error instanceof ApiError && state.error.isNotFound
    return (
      <>
        <PageHeader title={t(notFound ? 'details.notFound' : 'editListing.loadError')} />
        {notFound ? (
          <p>
            <Link to="/my-listings">{t('myListings.title')}</Link>
          </p>
        ) : (
          <ErrorState error={state.error} onRetry={retry} />
        )}
      </>
    )
  }
  const listing = state.data
  return (
    <NewListingPage
      key={listing.id}
      edit={{ id: listing.id, initial: fromListing(listing), hasPhoto: Boolean(listing.photo_url) }}
    />
  )
}
