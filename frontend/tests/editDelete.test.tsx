// FR-16 (#40): «Өңдеу» және «Жою» — өз хабарландыруын өңдеу және жою.

import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { ApiError } from '../src/api/errors'
import type { ListingDetails, ListingSummary, Page } from '../src/api/types'
import { fromListing, toListingUpdateInput } from '../src/features/listings/listingForm'
import { fakeListingsApi, renderApp, TEST_USER } from './renderApp'

const summary = (overrides: Partial<ListingSummary> = {}): ListingSummary => ({
  id: 'own-1',
  type: 'LOST',
  title: 'Синий рюкзак',
  category: 'ACCESSORIES',
  color: null,
  city: 'Астана',
  event_date: null,
  status: 'ACTIVE',
  photo_url: null,
  created_at: '2026-11-30T10:00:00Z',
  ...overrides,
})

const details: ListingDetails = {
  ...summary(),
  color: 'BLUE',
  description: 'Синий рюкзак с ноутбуком, забыт в столовой.',
  approximate_location: 'Столовая',
  event_date: '2026-11-29',
  contact_method: 'TELEGRAM',
  contact_value: '@example_test_contact',
  updated_at: '2026-11-30T10:00:00Z',
}

const page = (items: ListingSummary[]): Page<ListingSummary> => ({ items, total: items.length, page: 1, page_size: 20 })
const signedIn = { user: TEST_USER }

describe('delete my listing (FR-16)', () => {
  it('deletes after confirmation and removes the row', async () => {
    const remove = vi.fn().mockResolvedValue(undefined)
    renderApp('/my-listings', 'kk', {
      ...signedIn,
      listings: fakeListingsApi({
        mine: vi.fn().mockResolvedValue(page([summary(), summary({ id: 'own-2', title: 'Кілттер' })])),
        remove,
      }),
    })

    await userEvent.click(await screen.findByRole('button', { name: 'Жою: Синий рюкзак' }))
    const dialog = screen.getByRole('group', { name: /Хабарландыруды жою керек пе\?/ })
    const yes = within(dialog).getByRole('button', { name: 'Иә, жою' })
    expect(yes).toHaveFocus()
    await userEvent.click(yes)

    expect(remove).toHaveBeenCalledWith('own-1')
    expect(await screen.findByText('«Синий рюкзак» жойылды.')).toBeInTheDocument()
    expect(screen.queryByRole('link', { name: 'Синий рюкзак' })).not.toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Кілттер' })).toBeInTheDocument()
  })

  it('does nothing when deletion is cancelled', async () => {
    const remove = vi.fn()
    renderApp('/my-listings', 'ru', {
      ...signedIn,
      listings: fakeListingsApi({ mine: vi.fn().mockResolvedValue(page([summary()])), remove }),
    })

    await userEvent.click(await screen.findByRole('button', { name: 'Удалить: Синий рюкзак' }))
    await userEvent.click(screen.getByRole('button', { name: 'Отмена' }))

    expect(remove).not.toHaveBeenCalled()
    expect(screen.getByRole('link', { name: 'Синий рюкзак' })).toBeInTheDocument()
    await waitFor(() => expect(screen.getByRole('button', { name: 'Удалить: Синий рюкзак' })).toHaveFocus())
  })

  it('keeps the row and explains when deletion fails (e.g. 403)', async () => {
    renderApp('/my-listings', 'ru', {
      ...signedIn,
      listings: fakeListingsApi({
        mine: vi.fn().mockResolvedValue(page([summary()])),
        remove: vi.fn().mockRejectedValue(new ApiError(403, 'Only the author can change this listing')),
      }),
    })

    await userEvent.click(await screen.findByRole('button', { name: 'Удалить: Синий рюкзак' }))
    await userEvent.click(screen.getByRole('button', { name: 'Да, удалить' }))

    expect(await screen.findByRole('alert')).toHaveTextContent('Не удалось удалить. Попробуйте ещё раз.')
    expect(screen.getByRole('link', { name: 'Синий рюкзак' })).toBeInTheDocument()
  })

  it('offers delete and edit for returned listings too, but not «returned» again', async () => {
    renderApp('/my-listings', 'ru', {
      ...signedIn,
      listings: fakeListingsApi({ mine: vi.fn().mockResolvedValue(page([summary({ status: 'RETURNED' })])) }),
    })

    expect(await screen.findByRole('button', { name: 'Удалить: Синий рюкзак' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Изменить: Синий рюкзак' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /^Отметить возвращённым/ })).not.toBeInTheDocument()
  })

  it('with the mock backend the deleted listing leaves my listings and the catalog', async () => {
    const { router } = renderApp('/my-listings', 'ru', signedIn)
    await userEvent.click(await screen.findByRole('button', { name: 'Удалить: Найдена флешка' }))
    await userEvent.click(screen.getByRole('button', { name: 'Да, удалить' }))
    expect(await screen.findByText('«Найдена флешка» удалено.')).toBeInTheDocument()

    await router.navigate('/?q=флешка')
    expect(await screen.findByText('По этим фильтрам ничего не найдено.')).toBeInTheDocument()
  })
})

describe('edit my listing (FR-16)', () => {
  it('links each row to its edit page', async () => {
    renderApp('/my-listings', 'kk', {
      ...signedIn,
      listings: fakeListingsApi({ mine: vi.fn().mockResolvedValue(page([summary()])) }),
    })

    const link = await screen.findByRole('link', { name: 'Өңдеу: Синий рюкзак' })
    expect(link).toHaveAttribute('href', '/listings/own-1/edit')
  })

  it('fills the form, saves a new title and opens the listing with a notice', async () => {
    const update = vi.fn().mockResolvedValue({ ...details, title: 'Синий рюкзак Adidas' })
    const get = vi
      .fn()
      .mockResolvedValueOnce(details)
      .mockResolvedValue({ ...details, title: 'Синий рюкзак Adidas' })
    const { router } = renderApp('/listings/own-1/edit', 'ru', {
      ...signedIn,
      listings: fakeListingsApi({ get, update }),
    })

    expect(await screen.findByRole('heading', { level: 1, name: 'Редактирование объявления' })).toBeInTheDocument()
    const title = screen.getByLabelText(/Название/)
    expect(title).toHaveValue('Синий рюкзак')
    expect(screen.getByLabelText(/Описание/)).toHaveValue(details.description)

    await userEvent.clear(title)
    await userEvent.type(title, 'Синий рюкзак Adidas')
    await userEvent.click(screen.getByRole('button', { name: 'Сохранить изменения' }))

    await waitFor(() => expect(update).toHaveBeenCalledTimes(1))
    const [id, body] = update.mock.calls[0]!
    expect(id).toBe('own-1')
    expect(body).toMatchObject({
      title: 'Синий рюкзак Adidas',
      contact_consent: true,
      contact_method: 'TELEGRAM',
      contact_value: '@example_test_contact',
    })
    await waitFor(() => expect(router.state.location.pathname).toBe('/listings/own-1'))
    expect(await screen.findByText('Изменения сохранены.')).toBeInTheDocument()
  })

  it('explains when someone else tries to save (403)', async () => {
    renderApp('/listings/own-1/edit', 'kk', {
      ...signedIn,
      listings: fakeListingsApi({
        get: vi.fn().mockResolvedValue(details),
        update: vi.fn().mockRejectedValue(new ApiError(403, 'Only the author can change this listing')),
      }),
    })

    await userEvent.click(await screen.findByRole('button', { name: 'Өзгерістерді сақтау' }))

    expect(await screen.findByRole('alert')).toHaveTextContent('Тек автор өз хабарландыруын өзгерте алады.')
  })

  it('shows not found for a deleted listing', async () => {
    renderApp('/listings/gone/edit', 'ru', {
      ...signedIn,
      listings: fakeListingsApi({ get: vi.fn().mockRejectedValue(new ApiError(404, 'Listing not found')) }),
    })

    expect(await screen.findByRole('heading', { level: 1, name: 'Объявление не найдено' })).toBeInTheDocument()
  })

  it('requires sign-in', async () => {
    const { router } = renderApp('/listings/own-1/edit', 'ru')

    await waitFor(() => expect(router.state.location.pathname).toBe('/login'))
  })

  it('sends cleared optional fields as null and drops the contact without consent', () => {
    const values = { ...fromListing(details), approximate_location: '', event_date: '', color: '' as const }
    values.contact_consent = false

    const body = toListingUpdateInput(values)

    expect(body).toMatchObject({ approximate_location: null, event_date: null, color: null, contact_consent: false })
    expect(body).not.toHaveProperty('contact_value')
  })
})
