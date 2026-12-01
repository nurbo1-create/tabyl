import { buildQuery, requestJson } from './http'
import type { ListingDetails, ListingQuery, ListingSummary, NewListingInput, Page } from './types'

export interface ListingsApi {
  list(query: ListingQuery, signal?: AbortSignal): Promise<Page<ListingSummary>>
  get(id: string, signal?: AbortSignal): Promise<ListingDetails>
  create(input: NewListingInput): Promise<ListingDetails>
  uploadPhoto(id: string, file: File): Promise<ListingDetails>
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
}
