// Каталог сүзгілері мен URL арасындағы түрлендіру. Сүзгілер мекенжайда сақталады,
// сондықтан іздеу нәтижесімен сілтеме арқылы бөлісуге болады.

import { CATEGORIES, LISTING_TYPES } from '../../api/types'
import type { Category, ListingQuery, ListingType } from '../../api/types'

export type ListingFilters = Pick<ListingQuery, 'q' | 'type' | 'category' | 'city'>

export const FILTER_KEYS = ['q', 'type', 'category', 'city'] as const

/** Сүзгілерді URL-ден оқиды, API қабылдамайтын мәндерді тастайды. */
export function readFilters(search: URLSearchParams): ListingFilters {
  const filters: ListingFilters = {}
  const q = search.get('q')?.trim()
  if (q) filters.q = q.slice(0, 100)
  const type = search.get('type')
  if (type && (LISTING_TYPES as readonly string[]).includes(type)) filters.type = type as ListingType
  const category = search.get('category')
  if (category && (CATEGORIES as readonly string[]).includes(category)) {
    filters.category = category as Category
  }
  const city = search.get('city')?.trim()
  if (city) filters.city = city.slice(0, 100)
  return filters
}

/** Берілген сүзгілер үшін жаңа query жолы; әрқашан 1-бетке оралады. */
export function filtersToSearch(filters: ListingFilters): URLSearchParams {
  const search = new URLSearchParams()
  for (const key of FILTER_KEYS) {
    const value = filters[key]?.trim()
    if (value) search.set(key, value)
  }
  return search
}

/** Кемінде бір сүзгі таңдалған ба? */
export function hasFilters(filters: ListingFilters): boolean {
  return FILTER_KEYS.some((key) => Boolean(filters[key]))
}

/** Кэш және effect кілттері үшін тұрақты жол. */
export function filtersKey(filters: ListingFilters): string {
  return filtersToSearch(filters).toString()
}
