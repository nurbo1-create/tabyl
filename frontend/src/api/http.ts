import { ApiError, extractDetail } from './errors'

export const API_PREFIX = '/api/v1'

type QueryValue = string | number | undefined | null

export function buildQuery(params: Record<string, QueryValue>): string {
  const search = new URLSearchParams()
  for (const [key, value] of Object.entries(params)) {
    if (value === undefined || value === null || value === '') continue
    search.set(key, String(value))
  }
  const query = search.toString()
  return query ? `?${query}` : ''
}

/**
 * Same-origin JSON request. The session lives in an HttpOnly cookie, so the
 * browser sends it on its own (`credentials: 'same-origin'`); no token is ever
 * read or stored by JavaScript.
 */
export async function requestJson<T>(path: string, init: RequestInit = {}): Promise<T> {
  let response: Response
  try {
    response = await fetch(`${API_PREFIX}${path}`, {
      credentials: 'same-origin',
      ...init,
      headers: { Accept: 'application/json', ...init.headers },
    })
  } catch (error) {
    if (error instanceof DOMException && error.name === 'AbortError') throw error
    throw new ApiError(0, null)
  }

  if (!response.ok) {
    let body: unknown = null
    try {
      body = await response.json()
    } catch {
      // body was not JSON
    }
    throw new ApiError(response.status, extractDetail(body))
  }

  if (response.status === 204) return undefined as T
  return (await response.json()) as T
}
