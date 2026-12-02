// Каталог сүзгілері мен URL арасындағы түрлендіру. Сүзгілер мекенжайда сақталады,
// сондықтан іздеу нәтижесімен сілтеме арқылы бөлісуге болады.

import { CATEGORIES, COLORS, LISTING_TYPES, SORT_ORDERS } from '../../api/types'
import type { Category, Color, ListingQuery, ListingType, SortOrder } from '../../api/types'

export type ListingFilters = Pick<
  ListingQuery,
  'q' | 'type' | 'category' | 'color' | 'city' | 'date_from' | 'date_to' | 'sort'
>

export const FILTER_KEYS = [
  'q',
  'type',
  'category',
  'color',
  'city',
  'date_from',
  'date_to',
  'sort',
] as const

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/

function oneOf<T extends string>(values: readonly T[], value: string | null): T | undefined {
  return value && (values as readonly string[]).includes(value) ? (value as T) : undefined
}

/** Сүзгілерді URL-ден оқиды, API қабылдамайтын мәндерді тастайды. */
export function readFilters(search: URLSearchParams): ListingFilters {
  const filters: ListingFilters = {}
  const q = search.get('q')?.trim()
  if (q) filters.q = q.slice(0, 100)
  const type = oneOf<ListingType>(LISTING_TYPES, search.get('type'))
  if (type) filters.type = type
  const category = oneOf<Category>(CATEGORIES, search.get('category'))
  if (category) filters.category = category
  const color = oneOf<Color>(COLORS, search.get('color'))
  if (color) filters.color = color
  const city = search.get('city')?.trim()
  if (city) filters.city = city.slice(0, 100)
  for (const key of ['date_from', 'date_to'] as const) {
    const value = search.get(key)
    if (value && DATE_RE.test(value)) filters[key] = value
  }
  // Күндер ауысып қалса, ауыстырып қоямыз: сервер мұндай аралықты 422 деп қайтарады.
  if (filters.date_from && filters.date_to && filters.date_from > filters.date_to) {
    ;[filters.date_from, filters.date_to] = [filters.date_to, filters.date_from]
  }
  const sort = oneOf<SortOrder>(SORT_ORDERS, search.get('sort'))
  if (sort && sort !== 'newest') filters.sort = sort
  return filters
}

/** Берілген сүзгілер үшін жаңа query жолы; әрқашан 1-бетке оралады. */
export function filtersToSearch(filters: ListingFilters): URLSearchParams {
  const search = new URLSearchParams()
  for (const key of FILTER_KEYS) {
    const value = filters[key]?.trim()
    if (value && !(key === 'sort' && value === 'newest')) search.set(key, value)
  }
  return search
}

/** Кемінде бір сүзгі таңдалған ба? (Сұрыптау сүзгі емес.) */
export function hasFilters(filters: ListingFilters): boolean {
  return FILTER_KEYS.some((key) => key !== 'sort' && Boolean(filters[key]))
}

/** Кэш және effect кілттері үшін тұрақты жол. */
export function filtersKey(filters: ListingFilters): string {
  return filtersToSearch(filters).toString()
}
