import { useState } from 'react'
import type { CSSProperties, FormEvent } from 'react'
import { CATEGORIES, COLORS, LISTING_TYPES, SORT_ORDERS } from '../../api/types'
import type { Category, Color, ListingType, SortOrder } from '../../api/types'
import { useI18n } from '../../i18n/useI18n'
import { COLOR_SWATCH } from './colors'
import styles from './FilterBar.module.css'
import { filtersKey, hasFilters } from './filters'
import type { ListingFilters } from './filters'

/**
 * Каталог сүзгілері (ЗЖ 5, WBS 1.4): сөз (атау, сипаттама, орын), түр, санат, қала, түс,
 * оқиға күндерінің аралығы және сұрыптау. Мәтін өрісі жіберген кезде (Enter немесе батырма),
 * ал қалғандары бірден қолданылады. URL-ді ата-компонент басқарады.
 */
export function FilterBar({
  value,
  cities,
  onChange,
}: {
  value: ListingFilters
  /** Белсенді хабарландырулары бар қалалар (GET /listings/cities). */
  cities: string[]
  onChange: (next: ListingFilters) => void
}) {
  const { t } = useI18n()
  const [q, setQ] = useState(value.q ?? '')

  // URL сырттан өзгерсе (артқа батырмасы, тазалау), мәтін өрісін сәйкестендіреміз.
  const key = filtersKey(value)
  const [syncedKey, setSyncedKey] = useState(key)
  if (syncedKey !== key) {
    setSyncedKey(key)
    setQ(value.q ?? '')
  }

  const apply = (patch: Partial<ListingFilters>) => onChange({ ...value, q, ...patch })
  const submit = (event: FormEvent) => {
    event.preventDefault()
    apply({})
  }
  // URL-де бұрыннан тұрған, бірақ тізімде жоқ қала да таңдаулы болып көрінсін.
  const cityOptions = value.city && !cities.includes(value.city) ? [value.city, ...cities] : cities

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
                onChange={() => apply({ type: (type || undefined) as ListingType | undefined })}
              />
              <span>{type ? t(`type.${type}`) : t('filters.anyType')}</span>
            </label>
          ))}
        </div>
      </fieldset>

      <div className={styles.field}>
        <label htmlFor="filter-sort" className={styles.label}>
          {t('filters.sort')}
        </label>
        <select
          id="filter-sort"
          name="sort"
          className={styles.input}
          value={value.sort ?? 'newest'}
          onChange={(event) => apply({ sort: event.target.value as SortOrder })}
        >
          {SORT_ORDERS.map((sort) => (
            <option key={sort} value={sort}>
              {t(`sort.${sort}`)}
            </option>
          ))}
        </select>
      </div>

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
            apply({ category: (event.target.value || undefined) as Category | undefined })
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
        <select
          id="filter-city"
          name="city"
          className={styles.input}
          value={value.city ?? ''}
          onChange={(event) => apply({ city: event.target.value || undefined })}
        >
          <option value="">{t('filters.cityPlaceholder')}</option>
          {cityOptions.map((name) => (
            <option key={name} value={name}>
              {name}
            </option>
          ))}
        </select>
      </div>

      <div className={styles.field}>
        <label htmlFor="filter-date-from" className={styles.label}>
          {t('filters.dateFrom')}
        </label>
        <input
          id="filter-date-from"
          name="date_from"
          type="date"
          className={styles.input}
          value={value.date_from ?? ''}
          max={value.date_to}
          onChange={(event) => apply({ date_from: event.target.value || undefined })}
        />
      </div>

      <div className={styles.field}>
        <label htmlFor="filter-date-to" className={styles.label}>
          {t('filters.dateTo')}
        </label>
        <input
          id="filter-date-to"
          name="date_to"
          type="date"
          className={styles.input}
          value={value.date_to ?? ''}
          min={value.date_from}
          onChange={(event) => apply({ date_to: event.target.value || undefined })}
        />
      </div>

      <fieldset className={styles.colors}>
        <legend className={styles.label}>{t('filters.color')}</legend>
        <div className={styles.swatches}>
          {(['', ...COLORS] as const).map((color) => (
            <label key={color || 'any'} className={styles.swatch} title={color ? t(`color.${color}`) : t('filters.anyColor')}>
              <input
                type="radio"
                name="color"
                value={color}
                checked={(value.color ?? '') === color}
                onChange={() => apply({ color: (color || undefined) as Color | undefined })}
              />
              <span>
                {color ? (
                  <i
                    className={styles.dot}
                    style={{ '--swatch': COLOR_SWATCH[color] } as CSSProperties}
                    aria-hidden="true"
                  />
                ) : null}
                {color ? t(`color.${color}`) : t('filters.anyColor')}
              </span>
            </label>
          ))}
        </div>
      </fieldset>

      {hasFilters(value) ? (
        <button type="button" className={styles.reset} onClick={() => onChange({ sort: value.sort })}>
          {t('filters.reset')}
        </button>
      ) : null}
    </form>
  )
}
