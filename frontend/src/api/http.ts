import { ApiError, extractDetail } from './errors'

export const API_PREFIX = '/api/v1'

/**
 * CSRF (BE-03): the backend sets the readable `tabyl_csrf` cookie and expects
 * the same value in `X-CSRF-Token` on every state-changing request. Another
 * site cannot read this cookie, so it cannot forge the header.
 */
export const CSRF_COOKIE = 'tabyl_csrf'
export const CSRF_HEADER = 'X-CSRF-Token'
const UNSAFE_METHODS = new Set(['POST', 'PUT', 'PATCH', 'DELETE'])

export function readCookie(name: string): string | null {
  if (typeof document === 'undefined') return null
  for (const part of document.cookie.split(';')) {
    const [key, ...rest] = part.trim().split('=')
    if (key === name) return decodeURIComponent(rest.join('='))
  }
  return null
}

/** The CSRF token from the cookie, fetched from GET /auth/csrf on first use. */
async function csrfToken(): Promise<string | null> {
  const existing = readCookie(CSRF_COOKIE)
  if (existing) return existing
  try {
    const response = await fetch(`${API_PREFIX}/auth/csrf`, {
      credentials: 'same-origin',
      headers: { Accept: 'application/json' },
    })
    if (!response.ok) return null
    const body = (await response.json()) as { csrf_token?: unknown }
    return typeof body.csrf_token === 'string' ? body.csrf_token : readCookie(CSRF_COOKIE)
  } catch {
    return null // the request itself will then fail with a readable 403
  }
}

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
  const method = (init.method ?? 'GET').toUpperCase()
  const csrf: Record<string, string> = {}
  if (UNSAFE_METHODS.has(method)) {
    const token = await csrfToken()
    if (token) csrf[CSRF_HEADER] = token
  }

  let response: Response
  try {
    response = await fetch(`${API_PREFIX}${path}`, {
      credentials: 'same-origin',
      ...init,
      headers: { Accept: 'application/json', ...csrf, ...init.headers },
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
