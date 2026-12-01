import { useState } from 'react'
import type { FormEvent } from 'react'
import { CATEGORIES, LISTING_TYPES } from '../../api/types'
import type { Category, ListingType } from '../../api/types'
import { useI18n } from '../../i18n/useI18n'
import styles from './FilterBar.module.css'
import { filtersKey, hasFilters } from './filters'
import type { ListingFilters } from './filters'

// Тек ұсыныстар; кез келген қаланы жазуға болады.
const CITY_SUGGESTIONS = ['Астана', 'Алматы', 'Шымкент', 'Қарағанды', 'Ақтөбе', 'Павлодар']

/**
 * Каталог сүзгілері. Мәтін өрістері жіберген кезде (Enter немесе батырма), ал тізімдер бірден қолданылады.
 * URL-ді ата-компонент басқарады; бұл компонент тек жаңа сүзгілерді хабарлайды.
 */
export function FilterBar({
  value,
  onChange,
}: {
  value: ListingFilters
  onChange: (next: ListingFilters) => void
}) {
  const { t } = useI18n()
  const [q, setQ] = useState(value.q ?? '')
  const [city, setCity] = useState(value.city ?? '')

  // URL сырттан өзгерсе (артқа батырмасы, тазалау), мәтін өрістерін сәйкестендіреміз.
  const key = filtersKey(value)
  const [syncedKey, setSyncedKey] = useState(key)
  if (syncedKey !== key) {
    setSyncedKey(key)
    setQ(value.q ?? '')
    setCity(value.city ?? '')
  }

  const submit = (event: FormEvent) => {
    event.preventDefault()
    onChange({ ...value, q, city })
  }

  return (
    <form className={styles.bar} role="search" aria-label={t('filters.label')} onSubmit={submit}>
      <div className={styles.search}>
        <label htmlFor="filter-q" className={styles.label}>
          {t('filters.search')}
        </label>
        <div className={styles.searchRow}>
          <input
            id="filter-q"
            name="q"
            type="search"
            className={styles.input}
            value={q}
            maxLength={100}
            placeholder={t('filters.searchPlaceholder')}
            onChange={(event) => setQ(event.target.value)}
          />
          <button type="submit" className={styles.submit}>
            {t('filters.submit')}
          </button>
        </div>
      </div>

      <fieldset className={styles.types}>
        <legend className={styles.label}>{t('filters.type')}</legend>
        <div className={styles.segmented}>
          {(['', ...LISTING_TYPES] as const).map((type) => (
            <label key={type || 'any'} className={styles.segment}>
              <input
                type="radio"
                name="type"
                value={type}
                checked={(value.type ?? '') === type}
                onChange={() =>
                  onChange({ ...value, q, city, type: (type || undefined) as ListingType | undefined })
                }
              />
              <span>{type ? t(`type.${type}`) : t('filters.anyType')}</span>
            </label>
          ))}
        </div>
      </fieldset>

      <div className={styles.field}>
        <label htmlFor="filter-category" className={styles.label}>
          {t('filters.category')}
        </label>
        <select
          id="filter-category"
          name="category"
          className={styles.input}
          value={value.category ?? ''}
          onChange={(event) =>
            onChange({
              ...value,
              q,
              city,
              category: (event.target.value || undefined) as Category | undefined,
            })
          }
        >
          <option value="">{t('filters.anyCategory')}</option>
          {CATEGORIES.map((category) => (
            <option key={category} value={category}>
              {t(`category.${category}`)}
            </option>
          ))}
        </select>
      </div>

      <div className={styles.field}>
        <label htmlFor="filter-city" className={styles.label}>
          {t('filters.city')}
        </label>
        <input
          id="filter-city"
          name="city"
          className={styles.input}
          value={city}
          maxLength={100}
          list="filter-city-options"
          placeholder={t('filters.cityPlaceholder')}
          autoComplete="off"
          onChange={(event) => setCity(event.target.value)}
        />
        <datalist id="filter-city-options">
          {CITY_SUGGESTIONS.map((name) => (
            <option key={name} value={name} />
          ))}
        </datalist>
      </div>

      {hasFilters(value) ? (
        <button type="button" className={styles.reset} onClick={() => onChange({})}>
          {t('filters.reset')}
        </button>
      ) : null}
    </form>
  )
}
