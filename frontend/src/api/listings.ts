// Хабарландырулар API: каталог, толық бет, жасау, фото жүктеу, «Менің хабарландыруларым», мәртебе.

import { buildQuery, requestJson } from './http'
import type {
  ListingDetails,
  ListingMatch,
  ListingQuery,
  ListingSummary,
  ListingUpdateInput,
  NewListingInput,
  Page,
} from './types'

/** Нақты backend те, mock та осы әдістерді іске асырады. */
export interface ListingsApi {
  list(query: ListingQuery, signal?: AbortSignal): Promise<Page<ListingSummary>>
  get(id: string, signal?: AbortSignal): Promise<ListingDetails>
  create(input: NewListingInput): Promise<ListingDetails>
  uploadPhoto(id: string, file: File): Promise<ListingDetails>
  /** GET /listings/mine: автордың өз хабарландырулары, RETURNED мәртебесіндегілер де. */
  mine(query: Pick<ListingQuery, 'page' | 'page_size'>, signal?: AbortSignal): Promise<Page<ListingSummary>>
  /** PATCH /listings/{id}: тек автор өз хабарландыруын өңдейді (FR-16). */
  update(id: string, input: ListingUpdateInput): Promise<ListingDetails>
  /** DELETE /listings/{id}: тек автор, жұмсақ жою — каталогтан, тізімнен және сәйкестіктерден жоғалады. */
  remove(id: string): Promise<void>
  /** PATCH /listings/{id}/status: тек автор, ACTIVE → RETURNED. */
  markReturned(id: string): Promise<ListingDetails>
  /** GET /listings/cities: белсенді хабарландырулары бар қалалар, әліпби бойынша. */
  cities(signal?: AbortSignal): Promise<string[]>
  /** GET /listings/{id}/matches: Smart Matching, ең көбі 5 ұқсас хабарландыру. */
  matches(id: string, signal?: AbortSignal): Promise<ListingMatch[]>
}

export const httpListingsApi: ListingsApi = {
  list: (query, signal) =>
    requestJson<Page<ListingSummary>>(`/listings${buildQuery({ ...query })}`, { signal }),
  // encodeURIComponent: id мекенжайға қауіпсіз қойылады.
  get: (id, signal) =>
    requestJson<ListingDetails>(`/listings/${encodeURIComponent(id)}`, { signal }),
  create: (input) =>
    requestJson<ListingDetails>('/listings', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(input),
    }),
  // Фото хабарландыру жасалғаннан кейін бөлек сұраныспен, multipart/form-data түрінде жүктеледі.
  uploadPhoto: (id, file) => {
    const body = new FormData()
    body.append('image', file)
    return requestJson<ListingDetails>(`/listings/${encodeURIComponent(id)}/photo`, {
      method: 'POST',
      body,
    })
  },
  mine: (query, signal) =>
    requestJson<Page<ListingSummary>>(`/listings/mine${buildQuery({ ...query })}`, { signal }),
  update: (id, input) =>
    requestJson<ListingDetails>(`/listings/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(input),
    }),
  remove: (id) =>
    requestJson<void>(`/listings/${encodeURIComponent(id)}`, { method: 'DELETE' }),
  markReturned: (id) =>
    requestJson<ListingDetails>(`/listings/${encodeURIComponent(id)}/status`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status: 'RETURNED' }),
    }),
  cities: (signal) => requestJson<string[]>('/listings/cities', { signal }),
  matches: (id, signal) =>
    requestJson<ListingMatch[]>(`/listings/${encodeURIComponent(id)}/matches`, { signal }),
}
