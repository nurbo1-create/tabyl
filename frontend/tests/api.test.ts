import { afterEach, describe, expect, it, vi } from 'vitest'
import { ApiError, extractDetail } from '../src/api/errors'
import { buildQuery, requestJson } from '../src/api/http'
import { httpListingsApi } from '../src/api/listings'
import { createMockListingsApi } from '../src/api/mockListings'

afterEach(() => {
  vi.unstubAllGlobals()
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
})

describe('mock listings api', () => {
  const api = createMockListingsApi(undefined, 0)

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
