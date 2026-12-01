import { afterEach, describe, expect, it, vi } from 'vitest'
import { ApiError, extractDetail } from '../src/api/errors'
import { buildQuery, CSRF_HEADER, requestJson } from '../src/api/http'
import { httpAuthApi } from '../src/api/auth'
import { httpListingsApi } from '../src/api/listings'
import { createMockBackend } from '../src/api/mockBackend'
import { DEMO_PASSWORD, DEMO_USER } from '../src/api/mockAuth'

afterEach(() => {
  vi.unstubAllGlobals()
  document.cookie = 'tabyl_csrf=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/'
})

describe('CSRF header (BE-03)', () => {
  const headersOf = (init: RequestInit) => new Headers(init.headers)

  it('echoes the tabyl_csrf cookie on POST and PATCH, not on GET', async () => {
    document.cookie = 'tabyl_csrf=synthetic-token; path=/'
    const fetchMock = vi.fn().mockImplementation(() => Promise.resolve(new Response('{}', { status: 200 })))
    vi.stubGlobal('fetch', fetchMock)

    await httpListingsApi.get('abc')
    await httpAuthApi.login({ email: 'user@example.com', password: 'synthetic-pass' })
    await httpListingsApi.markReturned('abc')
    const [get, post, patch] = fetchMock.mock.calls as [string, RequestInit][]

    expect(headersOf(get![1]).has(CSRF_HEADER)).toBe(false)
    expect(headersOf(post![1]).get(CSRF_HEADER)).toBe('synthetic-token')
    expect(headersOf(patch![1]).get(CSRF_HEADER)).toBe('synthetic-token')
  })

  it('fetches a token from /auth/csrf when there is no cookie yet', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(new Response(JSON.stringify({ csrf_token: 'fresh-token' }), { status: 200 }))
      .mockResolvedValueOnce(new Response('{}', { status: 200 }))
    vi.stubGlobal('fetch', fetchMock)

    await httpAuthApi.register({ display_name: 'Test', email: 'user@example.com', password: 'synthetic-pass' })
    const [first, second] = fetchMock.mock.calls as [string, RequestInit][]

    expect(first![0]).toBe('/api/v1/auth/csrf')
    expect(second![0]).toBe('/api/v1/auth/register')
    expect(headersOf(second![1]).get(CSRF_HEADER)).toBe('fresh-token')
  })

  it('adds the header to photo uploads too', async () => {
    document.cookie = 'tabyl_csrf=synthetic-token; path=/'
    const fetchMock = vi.fn().mockResolvedValue(new Response('{}', { status: 200 }))
    vi.stubGlobal('fetch', fetchMock)

    await httpListingsApi.uploadPhoto('abc', new File(['x'], 'a.png', { type: 'image/png' }))
    const [, init] = fetchMock.mock.calls[0] as [string, RequestInit]

    expect(headersOf(init).get(CSRF_HEADER)).toBe('synthetic-token')
    expect(init.body).toBeInstanceOf(FormData)
  })
})

describe('http client', () => {
  it('builds query strings without empty values', () => {
    expect(buildQuery({ q: 'ключи', type: 'LOST', city: '', page: 2, category: undefined })).toBe(
      '?q=%D0%BA%D0%BB%D1%8E%D1%87%D0%B8&type=LOST&page=2',
    )
    expect(buildQuery({})).toBe('')
  })

  it('calls the contract path same-origin with cookies', async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ items: [], total: 0, page: 1, page_size: 12 }), { status: 200 }),
    )
    vi.stubGlobal('fetch', fetchMock)

    await httpListingsApi.list({ page: 1, page_size: 12 })
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit]
    expect(url).toBe('/api/v1/listings?page=1&page_size=12')
    expect(init.credentials).toBe('same-origin')
  })

  it('turns FastAPI error bodies (string or list) into ApiError', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(
        new Response(JSON.stringify({ detail: [{ msg: 'field required' }, { msg: 'too short' }] }), {
          status: 422,
        }),
      ),
    )
    await expect(requestJson('/listings')).rejects.toMatchObject({
      status: 422,
      detail: 'field required; too short',
    })
    expect(extractDetail({ detail: 'Not found' })).toBe('Not found')
    expect(extractDetail('<html>')).toBeNull()
  })

  it('reports network failures as status 0', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('Failed to fetch')))
    const error = await requestJson('/listings').catch((e: unknown) => e)
    expect(error).toBeInstanceOf(ApiError)
    expect((error as ApiError).isNetwork).toBe(true)
  })

  it('treats 401 from /auth/me as "not signed in" and keeps other errors', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(null, { status: 401 })))
    expect(await httpAuthApi.me()).toBeNull()

    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(null, { status: 500 })))
    await expect(httpAuthApi.me()).rejects.toMatchObject({ status: 500 })
  })

  it('sends login, my listings and the status change to the contract paths', async () => {
    document.cookie = 'tabyl_csrf=synthetic-token; path=/'
    const fetchMock = vi.fn().mockImplementation(() => Promise.resolve(new Response('{}', { status: 200 })))
    vi.stubGlobal('fetch', fetchMock)

    await httpAuthApi.login({ email: 'user@example.com', password: 'synthetic-pass' })
    await httpListingsApi.mine({ page: 2 })
    await httpListingsApi.markReturned('abc')
    const [login, mine, status] = fetchMock.mock.calls as [string, RequestInit][]

    expect(login).toEqual(['/api/v1/auth/login', expect.objectContaining({ method: 'POST' })])
    expect(mine?.[0]).toBe('/api/v1/listings/mine?page=2')
    expect(status).toEqual([
      '/api/v1/listings/abc/status',
      expect.objectContaining({ method: 'PATCH', body: JSON.stringify({ status: 'RETURNED' }) }),
    ])
  })
})

describe('mock listings api', () => {
  const api = createMockBackend({ latencyMs: 0 }).listings

  it('returns only ACTIVE listings, newest first, and filters like the contract', async () => {
    const all = await api.list({ page_size: 50 })
    expect(all.items.every((item) => item.status === 'ACTIVE')).toBe(true)
    const times = all.items.map((item) => item.created_at)
    expect([...times].sort().reverse()).toEqual(times)

    const lost = await api.list({ type: 'LOST', city: 'астана', page_size: 50 })
    expect(lost.items.length).toBeGreaterThan(0)
    expect(lost.items.every((item) => item.type === 'LOST' && item.city === 'Астана')).toBe(true)
    expect(lost.items[0]).not.toHaveProperty('contact_value')
  })

  it('clamps page size to 1..50 and returns 404 for missing listings', async () => {
    expect((await api.list({ page_size: 500 })).page_size).toBe(50)
    await expect(api.get('missing')).rejects.toMatchObject({ status: 404 })
  })
})

describe('mock auth and ownership', () => {
  const credentials = { email: DEMO_USER.email, password: DEMO_PASSWORD }

  it('keeps the session in memory and hides email from the public user', async () => {
    const { auth } = createMockBackend({ latencyMs: 0 })
    expect(await auth.me()).toBeNull()
    await expect(auth.login({ ...credentials, password: 'wrong-password' })).rejects.toMatchObject({ status: 401 })

    const user = await auth.login({ ...credentials, email: ' Demo@Example.com ' })
    expect(user).toEqual({ id: DEMO_USER.id, display_name: DEMO_USER.display_name, created_at: DEMO_USER.created_at })
    expect(await auth.me()).toMatchObject({ email: DEMO_USER.email })

    await auth.logout()
    expect(await auth.me()).toBeNull()
  })

  it('rejects a duplicate email and rate-limits repeated failed logins', async () => {
    const { auth } = createMockBackend({ latencyMs: 0 })
    await expect(
      auth.register({ display_name: 'Test', email: 'DEMO@example.com', password: 'long-enough' }),
    ).rejects.toMatchObject({ status: 409 })

    for (let i = 0; i < 5; i += 1) {
      await expect(auth.login({ ...credentials, password: 'nope-nope' })).rejects.toMatchObject({ status: 401 })
    }
    await expect(auth.login(credentials)).rejects.toMatchObject({ status: 429 })
  })

  it('requires a session for mine/status and lets only the author return a listing', async () => {
    const { auth, listings } = createMockBackend({ latencyMs: 0 })
    await expect(listings.mine({})).rejects.toMatchObject({ status: 401 })

    await auth.login(credentials)
    const mine = await listings.mine({ page_size: 50 })
    expect(mine.items.some((item) => item.status === 'RETURNED')).toBe(true)

    const active = mine.items.find((item) => item.status === 'ACTIVE')!
    const returned = await listings.markReturned(active.id)
    expect(returned.status).toBe('RETURNED')
    expect(await listings.markReturned(active.id)).toMatchObject({ status: 'RETURNED' })
    const catalog = await listings.list({ page_size: 50 })
    expect(catalog.items.map((item) => item.id)).not.toContain(active.id)
    // The author still sees the returned listing; others get 404.
    await expect(listings.get(active.id)).resolves.toMatchObject({ status: 'RETURNED' })

    const someoneElses = catalog.items.find((item) => !mine.items.some((own) => own.id === item.id))!
    await expect(listings.markReturned(someoneElses.id)).rejects.toMatchObject({ status: 403 })

    await auth.logout()
    await expect(listings.get(active.id)).rejects.toMatchObject({ status: 404 })
  })
})

describe('formatDate', async () => {
  const { formatDate } = await import('../src/lib/format')
  it('formats dates in Kazakh and Russian without relying on browser locale data', () => {
    expect(formatDate('2026-11-30', 'kk')).toBe('2026 ж. 30 қараша')
    expect(formatDate('2026-11-30', 'ru')).toBe('30 ноября 2026')
    // 20:00 UTC is already the next day in Kazakhstan (UTC+5)
    expect(formatDate('2026-11-30T20:00:00Z', 'ru')).toBe('1 декабря 2026')
    expect(formatDate('not a date', 'ru')).toBe('not a date')
  })
})
