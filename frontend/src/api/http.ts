// Backend-ке HTTP сұраныс жіберудің ортақ функциялары.
// Барлық сұраныс /api/v1 арқылы өтеді; Vite оларды FastAPI-ге (:8000) проксилейді.

import { ApiError, extractDetail } from './errors'

export const API_PREFIX = '/api/v1'

type QueryValue = string | number | undefined | null

/** Сүзгілер объектісінен "?q=...&type=..." жолын жасайды; бос мәндер өткізіліп жіберіледі. */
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
 * CSRF-тан қорғау (double submit, BE-03, 01.12.2026 келісілген): backend JavaScript оқи алатын
 * `tabyl_csrf` cookie орнатады, ал деректерді өзгертетін әр сұраныс оны `X-CSRF-Token`
 * тақырыбында қайтаруы керек. Сервер Origin тақырыбын да тексереді. Cookie әлі жоқ болса, null қайтарады.
 */
export function readCsrfToken(cookies: string = typeof document === 'undefined' ? '' : document.cookie) {
  for (const part of cookies.split(';')) {
    const [name, ...rest] = part.trim().split('=')
    if (name === CSRF_COOKIE) return decodeURIComponent(rest.join('='))
  }
  return null
}

/**
 * Бір origin ішіндегі JSON сұраныс. Сессия HttpOnly cookie-де сақталады, сондықтан браузер оны
 * өзі жібереді (`credentials: 'same-origin'`); JavaScript токенді ешқашан оқымайды және сақтамайды.
 * 2xx емес жауап немесе желі қатесі ApiError түрінде лақтырылады.
 */
export async function requestJson<T>(path: string, init: RequestInit = {}): Promise<T> {
  const method = (init.method ?? 'GET').toUpperCase()
  // GET сияқты қауіпсіз әдістерге CSRF токені керек емес: олар деректерді өзгертпейді.
  const csrf = SAFE_METHODS.has(method) ? null : readCsrfToken()
  let response: Response
  try {
    response = await fetch(`${API_PREFIX}${path}`, {
      credentials: 'same-origin',
      ...init,
      headers: { Accept: 'application/json', ...(csrf ? { [CSRF_HEADER]: csrf } : {}), ...init.headers },
    })
  } catch (error) {
    // Сұраныс тоқтатылса (мысалы, бет ауысты), қатені сол күйінде береміз; қалғаны желі қатесі (status 0).
    if (error instanceof DOMException && error.name === 'AbortError') throw error
    throw new ApiError(0, null)
  }

  if (!response.ok) {
    let body: unknown = null
    try {
      body = await response.json()
    } catch {
      // жауап денесі JSON емес
    }
    throw new ApiError(response.status, extractDetail(body))
  }

  // 204 No Content: жауапта дене жоқ (мысалы, шығу кезінде).
  if (response.status === 204) return undefined as T
  return (await response.json()) as T
}
