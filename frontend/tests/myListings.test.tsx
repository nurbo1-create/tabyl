import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { ApiError } from '../src/api/errors'
import type { ListingSummary, Page } from '../src/api/types'
import { fakeListingsApi, renderApp, TEST_USER } from './renderApp'

const own = (overrides: Partial<ListingSummary> = {}): ListingSummary => ({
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

const page = (items: ListingSummary[]): Page<ListingSummary> => ({ items, total: items.length, page: 1, page_size: 20 })

const signedIn = { user: TEST_USER }

describe('my listings (FE-06)', () => {
  it('shows only the author’s listings, returned ones included', async () => {
    renderApp('/my-listings', 'ru', signedIn)
    const rows = await screen.findAllByRole('article')

    // The mock gives the demo author 4 listings, one of them already returned.
    expect(rows).toHaveLength(4)
    expect(screen.getByRole('link', { name: 'Потерян серый рюкзак' })).toBeInTheDocument()
    expect(screen.queryByRole('link', { name: 'Найдены ключи с брелоком' })).not.toBeInTheDocument()
    expect(screen.getAllByText('Возвращено владельцу', { selector: 'span' })).toHaveLength(1)
    expect(screen.getAllByRole('button', { name: /^Отметить возвращённым:/ })).toHaveLength(3)
  })

  it('marks a listing returned after confirmation and hides it from the catalog', async () => {
    const { router } = renderApp('/my-listings', 'ru', signedIn)
    const start = await screen.findByRole('button', { name: 'Отметить возвращённым: Найдена флешка' })
    await userEvent.click(start)

    const dialog = screen.getByRole('group', { name: /Вещь вернулась к владельцу\?/ })
    expect(within(dialog).getByRole('button', { name: 'Да, возвращено' })).toHaveFocus()
    await userEvent.click(within(dialog).getByRole('button', { name: 'Да, возвращено' }))

    expect(await screen.findByText('«Найдена флешка» отмечено как возвращённое владельцу.')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Отметить возвращённым: Найдена флешка' })).not.toBeInTheDocument()

    await router.navigate('/?q=флешка')
    expect(await screen.findByText('По этим фильтрам ничего не найдено.')).toBeInTheDocument()
  })

  it('does nothing when the confirmation is cancelled', async () => {
    const markReturned = vi.fn()
    renderApp('/my-listings', 'ru', {
      ...signedIn,
      listings: fakeListingsApi({ mine: vi.fn().mockResolvedValue(page([own()])), markReturned }),
    })
    await userEvent.click(await screen.findByRole('button', { name: 'Отметить возвращённым: Синий рюкзак' }))
    await userEvent.click(screen.getByRole('button', { name: 'Отмена' }))

    expect(markReturned).not.toHaveBeenCalled()
    await waitFor(() =>
      expect(screen.getByRole('button', { name: 'Отметить возвращённым: Синий рюкзак' })).toHaveFocus(),
    )
  })

  it('keeps the listing active and explains when the status change fails', async () => {
    renderApp('/my-listings', 'ru', {
      ...signedIn,
      listings: fakeListingsApi({
        mine: vi.fn().mockResolvedValue(page([own()])),
        markReturned: vi.fn().mockRejectedValue(new ApiError(500, null)),
      }),
    })
    await userEvent.click(await screen.findByRole('button', { name: 'Отметить возвращённым: Синий рюкзак' }))
    await userEvent.click(screen.getByRole('button', { name: 'Да, возвращено' }))

    expect(await screen.findByRole('alert')).toHaveTextContent('Не удалось изменить статус.')
    expect(screen.getByRole('button', { name: 'Да, возвращено' })).toBeEnabled()
  })

  it('offers to create the first listing when there are none', async () => {
    renderApp('/my-listings', 'ru', {
      ...signedIn,
      listings: fakeListingsApi({ mine: vi.fn().mockResolvedValue(page([])) }),
    })
    expect(await screen.findByText('У вас пока нет объявлений.')).toBeInTheDocument()
    expect(screen.getAllByRole('link', { name: 'Подать объявление' })).toHaveLength(2)
  })

  it('sends the person to login when the session has expired (401)', async () => {
    const { router } = renderApp('/my-listings', 'ru', {
      ...signedIn,
      listings: fakeListingsApi({ mine: vi.fn().mockRejectedValue(new ApiError(401, 'Not authenticated')) }),
    })
    await waitFor(() => expect(router.state.location.pathname).toBe('/login'))
    expect(screen.getByText('Чтобы открыть эту страницу, сначала войдите.')).toBeInTheDocument()
  })
})
