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

export const CSRF_COOKIE = 'tabyl_csrf'
export const CSRF_HEADER = 'X-CSRF-Token'
const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS'])

/**
 * Double-submit CSRF token (BE-03, agreed 01.12.2026): the backend sets a
 * readable `tabyl_csrf` cookie and checks that state-changing requests echo it
 * in `X-CSRF-Token`, plus the Origin header. Returns null while there is none.
 */
export function readCsrfToken(cookies: string = typeof document === 'undefined' ? '' : document.cookie) {
  for (const part of cookies.split(';')) {
    const [name, ...rest] = part.trim().split('=')
    if (name === CSRF_COOKIE) return decodeURIComponent(rest.join('='))
  }
  return null
}

/**
 * Same-origin JSON request. The session lives in an HttpOnly cookie, so the
 * browser sends it on its own (`credentials: 'same-origin'`); no token is ever
 * read or stored by JavaScript.
 */
export async function requestJson<T>(path: string, init: RequestInit = {}): Promise<T> {
  const method = (init.method ?? 'GET').toUpperCase()
  const csrf = SAFE_METHODS.has(method) ? null : readCsrfToken()
  let response: Response
  try {
    response = await fetch(`${API_PREFIX}${path}`, {
      credentials: 'same-origin',
      ...init,
      headers: { Accept: 'application/json', ...(csrf ? { [CSRF_HEADER]: csrf } : {}), ...init.headers },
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
