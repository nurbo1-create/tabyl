import { screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { ApiError } from '../src/api/errors'
import type { ListingsApi } from '../src/api/listings'
import type { ListingDetails } from '../src/api/types'
import { contactHref } from '../src/features/listings/contactHref'
import { fakeListingsApi, renderApp, TEST_USER } from './renderApp'

const base: ListingDetails = {
  id: 'abc',
  type: 'FOUND',
  title: 'Найдены ключи',
  category: 'KEYS',
  color: 'GRAY',
  city: 'Астана',
  status: 'ACTIVE',
  photo_url: null,
  created_at: '2026-11-30T12:00:00Z',
  updated_at: '2026-11-30T12:00:00Z',
  description: 'Связка ключей у остановки.',
  approximate_location: 'Остановка «Университет»',
  event_date: '2026-11-29',
  contact_method: 'TELEGRAM',
  contact_value: '@example_test_contact',
}

function apiReturning(get: ListingsApi['get']): ListingsApi {
  return fakeListingsApi({ get })
}

describe('listing details', () => {
  it('shows the fields and the consented contact', async () => {
    renderApp('/listings/abc', 'ru', { listings: apiReturning(vi.fn().mockResolvedValue(base)) })

    expect(await screen.findByRole('heading', { level: 1, name: 'Найдены ключи' })).toBeInTheDocument()
    expect(screen.getByText('Найдено')).toBeInTheDocument()
    expect(screen.getAllByText('Ключи').length).toBeGreaterThan(0)
    expect(screen.getByText('Остановка «Университет»')).toBeInTheDocument()
    expect(screen.getByText('Нет фото')).toBeInTheDocument()
    const contact = screen.getByRole('link', { name: '@example_test_contact' })
    expect(contact).toHaveAttribute('href', 'https://t.me/example_test_contact')
    expect(contact).toHaveAttribute('rel', 'noopener noreferrer')
  })

  it('tells a signed-in user when the author did not publish a contact', async () => {
    const listing = { ...base, contact_method: null, contact_value: null }
    renderApp('/listings/abc', 'ru', {
      listings: apiReturning(vi.fn().mockResolvedValue(listing)),
      user: TEST_USER,
    })

    expect(await screen.findByText('Автор не опубликовал контакт.')).toBeInTheDocument()
    expect(screen.queryByText('@example_test_contact')).not.toBeInTheDocument()
  })

  it('asks a guest to sign in instead of showing a contact (R-D01)', async () => {
    // The real API sends no contact to guests.
    const listing = { ...base, contact_method: null, contact_value: null }
    const { router } = renderApp('/listings/abc', 'kk', {
      listings: apiReturning(vi.fn().mockResolvedValue(listing)),
    })

    const link = await screen.findByRole('link', { name: 'Байланысу үшін кіріңіз' })
    expect(link).toHaveAttribute('href', '/login')
    expect(screen.queryByText('@example_test_contact')).not.toBeInTheDocument()

    link.click()
    expect(await screen.findByRole('heading', { level: 1 })).toBeInTheDocument()
    expect(router.state.location.pathname).toBe('/login')
    expect(router.state.location.state).toEqual({ from: '/listings/abc' })
  })

  it('mock backend hides the contact from guests and shows it after sign-in', async () => {
    const { createMockBackend } = await import('../src/api/mockBackend')
    const guest = createMockBackend({ latencyMs: 0, signedIn: false })
    const signedIn = createMockBackend({ latencyMs: 0, signedIn: true })
    const first = (await guest.listings.list({ page: 1, page_size: 50 })).items.map((i) => i.id)
    const withContact = await Promise.all(first.map((id) => signedIn.listings.get(id)))
    const id = withContact.find((l) => l.contact_value)!.id

    expect((await guest.listings.get(id)).contact_value).toBeNull()
    expect((await signedIn.listings.get(id)).contact_value).toBeTruthy()
  })

  it('shows a not-found message for a missing listing', async () => {
    renderApp('/listings/missing', 'ru', {
      listings: apiReturning(vi.fn().mockRejectedValue(new ApiError(404, 'Listing not found'))),
    })
    expect(
      await screen.findByRole('heading', { level: 1, name: 'Объявление не найдено' }),
    ).toBeInTheDocument()
  })

  it('shows a generic error with retry for server errors', async () => {
    renderApp('/listings/abc', 'ru', {
      listings: apiReturning(vi.fn().mockRejectedValue(new ApiError(500, 'boom'))),
    })
    expect(await screen.findByRole('alert')).toHaveTextContent('Не удалось загрузить данные.')
    expect(screen.queryByText('boom')).not.toBeInTheDocument()
  })

  it('renders the photo with the title as alt text', async () => {
    const listing = { ...base, photo_url: '/media/0000.webp' }
    renderApp('/listings/abc', 'ru', { listings: apiReturning(vi.fn().mockResolvedValue(listing)) })
    expect(await screen.findByRole('img', { name: 'Найдены ключи' })).toHaveAttribute(
      'src',
      '/media/0000.webp',
    )
  })
})

describe('contactHref', () => {
  it('builds safe links only for values that match the method', () => {
    expect(contactHref('TELEGRAM', '@example_test_contact')).toBe('https://t.me/example_test_contact')
    expect(contactHref('TELEGRAM', 'javascript:alert(1)')).toBeNull()
    expect(contactHref('EMAIL', 'user@example.com')).toBe('mailto:user@example.com')
    expect(contactHref('EMAIL', 'not an email')).toBeNull()
    expect(contactHref('PHONE', '+7 700 000 00 00')).toBe('tel:+77000000000')
    expect(contactHref('PHONE', 'call me')).toBeNull()
  })
})

describe('Smart Matching block (UAT-06)', () => {
  it('shows likely counterparts with score and reasons', async () => {
    const counterpart = {
      id: 'lost-1',
      type: 'LOST' as const,
      title: 'Потеряны серые ключи',
      category: 'KEYS' as const,
      color: 'GRAY' as const,
      city: 'Астана',
      event_date: '2026-11-28',
      status: 'ACTIVE' as const,
      photo_url: null,
      created_at: '2026-11-28T12:00:00Z',
    }
    const matches = vi.fn().mockResolvedValue([
      { listing: counterpart, score: 90, reasons: ['category', 'color', 'city', 'date'] },
    ])
    const listings = fakeListingsApi({ get: vi.fn().mockResolvedValue(base), matches })
    renderApp('/listings/abc', 'ru', { listings })

    expect(await screen.findByRole('heading', { name: 'Похожие объявления' })).toBeInTheDocument()
    expect(await screen.findByText('совпадение 90%')).toBeInTheDocument()
    expect(screen.getByText('категория · цвет · город · дата')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Потеряны серые ключи' })).toHaveAttribute(
      'href',
      '/listings/lost-1',
    )
    expect(matches).toHaveBeenCalledWith('abc', expect.any(AbortSignal))
  })

  it('says so when there are no matches', async () => {
    const listings = fakeListingsApi({ get: vi.fn().mockResolvedValue(base) })
    renderApp('/listings/abc', 'ru', { listings })
    expect(await screen.findByText('Похожих объявлений пока нет.')).toBeInTheDocument()
  })
})
