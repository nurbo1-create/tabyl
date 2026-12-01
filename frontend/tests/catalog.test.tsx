import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { ApiError } from '../src/api/errors'
import type { ListingsApi } from '../src/api/listings'
import { MOCK_LISTINGS } from '../src/api/mockListings'
import { renderApp } from './renderApp'

const activeCount = MOCK_LISTINGS.filter((item) => item.status === 'ACTIVE').length

function stubApi(overrides: Partial<ListingsApi>): ListingsApi {
  return {
    list: vi.fn().mockResolvedValue({ items: [], total: 0, page: 1, page_size: 12 }),
    get: vi.fn().mockRejectedValue(new ApiError(404, null)),
    ...overrides,
  }
}

describe('catalog', () => {
  it('shows a loading state, then active listings newest first with type badges', async () => {
    renderApp('/', 'ru')
    expect(screen.getByText('Загрузка…')).toBeInTheDocument()

    const cards = await screen.findAllByRole('article')
    expect(cards).toHaveLength(12)
    expect(within(cards[0]!).getByRole('link', { name: 'Студенттік билет жоғалды' })).toHaveAttribute(
      'href',
      '/listings/00000000-0000-4000-8000-000000000001',
    )
    expect(within(cards[0]!).getByText('Потеряно')).toBeInTheDocument()
    expect(within(cards[1]!).getByText('Найдено')).toBeInTheDocument()
    expect(screen.getByText(`Объявлений: ${activeCount}`)).toBeInTheDocument()
  })

  it('never shows returned listings or contacts in the catalog', async () => {
    renderApp('/?page=1', 'ru')
    await screen.findAllByRole('article')
    expect(screen.queryByText('Потерян серый рюкзак')).not.toBeInTheDocument()
    expect(screen.queryByText('@example_test_contact')).not.toBeInTheDocument()
  })

  it('paginates through the URL and keeps other query parameters', async () => {
    const { router } = renderApp('/?q=test', 'ru')
    await screen.findAllByRole('article')
    const pages = Math.ceil(activeCount / 12)
    expect(screen.getByText(`Страница 1 из ${pages}`)).toBeInTheDocument()

    await userEvent.click(screen.getByRole('link', { name: 'Вперёд' }))
    await screen.findByText(`Страница 2 из ${pages}`)
    expect(router.state.location.search).toBe('?q=test&page=2')
  })

  it('treats an invalid page number as the first page', async () => {
    const list = vi.fn().mockResolvedValue({ items: [], total: 0, page: 1, page_size: 12 })
    renderApp('/?page=abc', 'ru', { listings: stubApi({ list }) })
    await screen.findByText('Пока нет активных объявлений.')
    expect(list).toHaveBeenCalledWith({ page: 1, page_size: 12 }, expect.any(AbortSignal))
  })

  it('shows an empty state with a call to action', async () => {
    renderApp('/', 'ru', { listings: stubApi({}) })
    expect(await screen.findByText('Пока нет активных объявлений.')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Подать первое объявление' })).toHaveAttribute(
      'href',
      '/listings/new',
    )
  })

  it('shows an error with retry and recovers', async () => {
    const list = vi
      .fn()
      .mockRejectedValueOnce(new ApiError(0, null))
      .mockResolvedValueOnce({ items: [], total: 0, page: 1, page_size: 12 })
    renderApp('/', 'ru', { listings: stubApi({ list }) })

    expect(await screen.findByRole('alert')).toHaveTextContent('Не удалось подключиться к серверу')
    await userEvent.click(screen.getByRole('button', { name: 'Повторить' }))
    expect(await screen.findByText('Пока нет активных объявлений.')).toBeInTheDocument()
    expect(list).toHaveBeenCalledTimes(2)
  })

  it('shows the MOCK ONLY banner only when synthetic data is on', async () => {
    const { unmount } = renderApp('/', 'ru', { isMock: true })
    expect(screen.getByRole('note')).toHaveTextContent('MOCK ONLY')
    unmount()

    renderApp('/', 'ru')
    expect(screen.queryByRole('note')).not.toBeInTheDocument()
  })
})
