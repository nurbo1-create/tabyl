import { buildQuery, requestJson } from './http'
import type { ListingDetails, ListingQuery, ListingSummary, Page } from './types'

export interface ListingsApi {
  list(query: ListingQuery, signal?: AbortSignal): Promise<Page<ListingSummary>>
  get(id: string, signal?: AbortSignal): Promise<ListingDetails>
}

export const httpListingsApi: ListingsApi = {
  list: (query, signal) =>
    requestJson<Page<ListingSummary>>(`/listings${buildQuery({ ...query })}`, { signal }),
  get: (id, signal) =>
    requestJson<ListingDetails>(`/listings/${encodeURIComponent(id)}`, { signal }),
}
