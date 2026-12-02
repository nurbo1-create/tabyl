// Басты бет: хабарландырулар каталогы, сүзгілер және беттеу. Кіру қажет емес.

import type { CSSProperties } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { useApi } from '../api/ApiProvider'
import { FilterBar } from '../features/listings/FilterBar'
import { filtersKey, filtersToSearch, hasFilters, readFilters } from '../features/listings/filters'
import type { ListingFilters } from '../features/listings/filters'
import { EmptyState, ErrorState, LoadingGrid } from '../components/States'
import { PageHeader } from '../components/PageHeader'
import { Pagination } from '../components/Pagination'
import { ListingCard } from '../features/listings/ListingCard'
import gridStyles from '../features/listings/listingGrid.module.css'
import { useI18n } from '../i18n/useI18n'
import { useAsync } from '../lib/useAsync'
import emptyStyles from './CatalogPage.module.css'

// Бір беттегі хабарландырулар саны.
export const CATALOG_PAGE_SIZE = 12

/** URL-ден бет нөмірін оқиды; қате немесе жоқ болса, 1. */
function readPage(search: URLSearchParams) {
  const value = Number(search.get('page'))
  return Number.isInteger(value) && value > 0 ? value : 1
}

export function CatalogPage() {
  const { t } = useI18n()
  const { listings } = useApi()
  const [search, setSearch] = useSearchParams()
  const page = readPage(search)
  const filters = readFilters(search)
  const filtered = hasFilters(filters)

  // Сүзгілер немесе бет өзгерген сайын каталог қайта жүктеледі.
  const { state, retry } = useAsync(`catalog:${filtersKey(filters)}:${page}`, (signal) =>
    listings.list({ ...filters, page, page_size: CATALOG_PAGE_SIZE }, signal),
  )

  // Қала сүзгісінің тізімі: тек белсенді хабарландырулары бар қалалар.
  const { state: citiesState } = useAsync('catalog:cities', (signal) => listings.cities(signal))
  const cities = citiesState.status === 'success' ? citiesState.data : []

  // Сүзгілерді URL-ге жазамыз: бетті жаңартқанда немесе сілтемемен бөліскенде сақталады.
  const applyFilters = (next: ListingFilters) => setSearch(filtersToSearch(next))

  return (
    <>
      <PageHeader title={t('catalog.title')} lead={t('catalog.lead')} />
      <FilterBar value={filters} cities={cities} onChange={applyFilters} />

      {state.status === 'loading' ? <LoadingGrid /> : null}

      {state.status === 'error' ? <ErrorState error={state.error} onRetry={retry} /> : null}

      {/* Сүзгі бойынша ештеңе табылмады: сүзгілерді тазалауды ұсынамыз. */}
      {state.status === 'success' && state.data.items.length === 0 && filtered ? (
        <EmptyState
          action={
            <button type="button" className={emptyStyles.action} onClick={() => applyFilters({ sort: filters.sort })}>
              {t('filters.reset')}
            </button>
          }
        >
          <strong>{t('filters.noResults')}</strong> {t('filters.noResultsHint')}
        </EmptyState>
      ) : null}

      {/* Каталог мүлде бос: бірінші хабарландыруды беруді ұсынамыз. */}
      {state.status === 'success' && state.data.items.length === 0 && !filtered ? (
        <EmptyState
          action={
            <Link to="/listings/new" className={emptyStyles.action}>
              {t('catalog.emptyAction')}
            </Link>
          }
        >
          {t('catalog.empty')}
        </EmptyState>
      ) : null}

      {state.status === 'success' && state.data.items.length > 0 ? (
        <>
          <p className={gridStyles.summary}>{t('catalog.count', { count: state.data.total })}</p>
          <ul className={gridStyles.grid}>
            {state.data.items.map((listing, index) => (
              <li
                key={listing.id}
                className={gridStyles.item}
                style={{ '--index': index } as CSSProperties}
              >
                <ListingCard listing={listing} />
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
