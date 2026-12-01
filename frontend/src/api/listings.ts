import { buildQuery, requestJson } from './http'
import type { ListingDetails, ListingQuery, ListingSummary, NewListingInput, Page } from './types'

export interface ListingsApi {
  list(query: ListingQuery, signal?: AbortSignal): Promise<Page<ListingSummary>>
  get(id: string, signal?: AbortSignal): Promise<ListingDetails>
  create(input: NewListingInput): Promise<ListingDetails>
  uploadPhoto(id: string, file: File): Promise<ListingDetails>
  /** GET /listings/mine — the author's own listings, RETURNED included. */
  mine(query: Pick<ListingQuery, 'page' | 'page_size'>, signal?: AbortSignal): Promise<Page<ListingSummary>>
  /** PATCH /listings/{id}/status — only the author, ACTIVE → RETURNED. */
  markReturned(id: string): Promise<ListingDetails>
}

export const httpListingsApi: ListingsApi = {
  list: (query, signal) =>
    requestJson<Page<ListingSummary>>(`/listings${buildQuery({ ...query })}`, { signal }),
  get: (id, signal) =>
    requestJson<ListingDetails>(`/listings/${encodeURIComponent(id)}`, { signal }),
  // TODO(BE-03): add the CSRF header once Абыл and Нурбек agree on the mechanism.
  create: (input) =>
    requestJson<ListingDetails>('/listings', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(input),
    }),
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
  markReturned: (id) =>
    requestJson<ListingDetails>(`/listings/${encodeURIComponent(id)}/status`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status: 'RETURNED' }),
    }),
}
