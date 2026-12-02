import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import type { ListingsApi } from '../src/api/listings'
import { MOCK_LISTINGS } from '../src/api/mockListings'
import { filtersToSearch, readFilters } from '../src/features/listings/filters'
import { fakeListingsApi, renderApp } from './renderApp'

const active = MOCK_LISTINGS.filter((item) => item.status === 'ACTIVE')

describe('catalog filters', () => {
  it('searches by text on submit and shows only matching listings', async () => {
    const { router } = renderApp('/', 'ru')
    await screen.findAllByRole('article')

    await userEvent.type(screen.getByRole('searchbox', { name: 'Поиск' }), 'ключ')
    await userEvent.click(screen.getByRole('button', { name: 'Найти' }))

    expect(router.state.location.search).toBe('?q=%D0%BA%D0%BB%D1%8E%D1%87')
    const cards = await screen.findAllByRole('article')
    const expected = active.filter((item) =>
      `${item.title} ${item.description}`.toLocaleLowerCase().includes('ключ'),
    )
    expect(cards).toHaveLength(expected.length)
  })

  it('filters by type, category and city together and resets to page 1', async () => {
    const { router } = renderApp('/?page=2', 'ru')
    await screen.findAllByRole('article')

    await userEvent.click(screen.getByRole('radio', { name: 'Потеряно' }))
    await userEvent.selectOptions(screen.getByRole('combobox', { name: 'Категория' }), 'DOCUMENTS')
    // Город выбирается из списка городов с объявлениями (GET /listings/cities).
    await screen.findByRole('option', { name: 'Астана' })
    await userEvent.selectOptions(screen.getByRole('combobox', { name: 'Город' }), 'Астана')

    expect(router.state.location.search).toBe('?type=LOST&category=DOCUMENTS&city=%D0%90%D1%81%D1%82%D0%B0%D0%BD%D0%B0')
    const cards = await screen.findAllByRole('article')
    const expected = active.filter(
      (item) => item.type === 'LOST' && item.category === 'DOCUMENTS' && item.city === 'Астана',
    )
    expect(cards).toHaveLength(expected.length)
    for (const card of cards) expect(within(card).getByText('Потеряно')).toBeInTheDocument()
  })

  it('restores filters from the URL into the form', async () => {
    renderApp('/?q=%D0%BA%D0%BB%D1%8E%D1%87&type=FOUND&category=KEYS&city=Алматы', 'ru')
    expect(screen.getByRole('searchbox', { name: 'Поиск' })).toHaveValue('ключ')
    expect(screen.getByRole('radio', { name: 'Найдено' })).toBeChecked()
    expect(screen.getByRole('combobox', { name: 'Категория' })).toHaveValue('KEYS')
    expect(screen.getByRole('combobox', { name: 'Город' })).toHaveValue('Алматы')
  })

  it('shows a no-results state with a reset that clears every filter', async () => {
    const { router } = renderApp('/?q=zzzz-nothing&type=FOUND', 'ru')
    expect(await screen.findByText('По этим фильтрам ничего не найдено.')).toBeInTheDocument()

    const resets = screen.getAllByRole('button', { name: 'Сбросить фильтры' })
    await userEvent.click(resets[resets.length - 1]!)

    expect(router.state.location.search).toBe('')
    expect(await screen.findAllByRole('article')).toHaveLength(12)
    expect(screen.getByRole('searchbox', { name: 'Поиск' })).toHaveValue('')
    expect(screen.getByRole('radio', { name: 'Все' })).toBeChecked()
  })

  it('sends only valid filters to the API', async () => {
    const list = vi.fn().mockResolvedValue({ items: [], total: 0, page: 1, page_size: 12 })
    const listings: ListingsApi = fakeListingsApi({ list })
    renderApp('/?type=STOLEN&category=CARS&city=%20Астана%20&q=', 'ru', { listings })
    await screen.findByText('По этим фильтрам ничего не найдено.')
    expect(list).toHaveBeenCalledWith({ city: 'Астана', page: 1, page_size: 12 }, expect.any(AbortSignal))
  })

  it('keeps filters when paging', async () => {
    const found = active.filter((item) => item.type === 'FOUND').length
    expect(found).toBeGreaterThan(12)
    const { router } = renderApp('/?type=FOUND', 'ru')
    await screen.findAllByRole('article')

    await userEvent.click(screen.getByRole('link', { name: 'Вперёд' }))
    expect(router.state.location.search).toBe('?type=FOUND&page=2')
    expect(await screen.findAllByRole('article')).toHaveLength(found - 12)
  })
})

describe('colour, date and sort filters (Lab 5, WBS 1.4.2)', () => {
  it('filters by colour from the swatches', async () => {
    const { router } = renderApp('/', 'ru')
    await screen.findAllByRole('article')

    await userEvent.click(screen.getByRole('radio', { name: 'Чёрный' }))

    expect(router.state.location.search).toBe('?color=BLACK')
    const cards = await screen.findAllByRole('article')
    const expected = active.filter((item) => item.color === 'BLACK')
    expect(cards).toHaveLength(Math.min(12, expected.length))
    for (const card of cards) expect(within(card).getByText('Чёрный')).toBeInTheDocument()
  })

  it('sends the date range and sort order to the API', async () => {
    const list = vi.fn().mockResolvedValue({ items: [], total: 0, page: 1, page_size: 12 })
    const listings: ListingsApi = fakeListingsApi({ list })
    renderApp('/?date_from=2026-11-01&date_to=2026-11-20&sort=event_date&color=RED', 'ru', {
      listings,
    })
    await screen.findByText('По этим фильтрам ничего не найдено.')
    expect(list).toHaveBeenCalledWith(
      {
        color: 'RED',
        date_from: '2026-11-01',
        date_to: '2026-11-20',
        sort: 'event_date',
        page: 1,
        page_size: 12,
      },
      expect.any(AbortSignal),
    )
    expect(screen.getByLabelText('Дата, с')).toHaveValue('2026-11-01')
    expect(screen.getByRole('combobox', { name: 'Сортировка' })).toHaveValue('event_date')
  })

  it('drops invalid values and swaps a reversed date range', () => {
    const filters = readFilters(
      new URLSearchParams('color=PINK&date_from=2026-11-20&date_to=2026-11-01&sort=random'),
    )
    expect(filters).toEqual({ date_from: '2026-11-01', date_to: '2026-11-20' })
  })
})

describe('filter URL helpers', () => {
  it('round-trips and trims values', () => {
    const search = new URLSearchParams('q=%20key%20&type=LOST&category=KEYS&city=Астана&page=3')
    const filters = readFilters(search)
    expect(filters).toEqual({ q: 'key', type: 'LOST', category: 'KEYS', city: 'Астана' })
    expect(filtersToSearch(filters).toString()).toBe(
      'q=key&type=LOST&category=KEYS&city=%D0%90%D1%81%D1%82%D0%B0%D0%BD%D0%B0',
    )
  })
})
