import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { renderApp, TEST_USER } from './renderApp'

describe('routing', () => {
  it.each([
    ['/', 'Потерянные и найденные вещи'],
    ['/listings/new', 'Новое объявление'],
    ['/login', 'Вход'],
    ['/register', 'Регистрация'],
    ['/my-listings', 'Мои объявления'],
  ])('renders %s inside the shared layout', (path, heading) => {
    const guarded = path === '/listings/new' || path === '/my-listings'
    renderApp(path, 'ru', { user: guarded ? TEST_USER : null })
    expect(screen.getByRole('heading', { level: 1, name: heading })).toBeInTheDocument()
    expect(screen.getByRole('navigation', { name: 'Главное меню' })).toBeInTheDocument()
    expect(screen.getByRole('main')).toBeInTheDocument()
  })

  it('matches /listings/new before the dynamic /listings/:id route', () => {
    renderApp('/listings/new', 'ru', { user: TEST_USER })
    expect(screen.getByRole('button', { name: 'Опубликовать' })).toBeInTheDocument()
  })

  it('shows a 404 page with a way back to the catalog for unknown paths', async () => {
    const { router } = renderApp('/no-such-page', 'ru')
    expect(screen.getByRole('heading', { level: 1, name: 'Страница не найдена' })).toBeInTheDocument()

    await userEvent.click(screen.getByRole('link', { name: 'Вернуться к объявлениям' }))
    expect(router.state.location.pathname).toBe('/')
  })

  it('marks the current page in the navigation', () => {
    renderApp('/my-listings', 'ru', { user: TEST_USER })
    expect(screen.getByRole('link', { name: 'Мои объявления' })).toHaveAttribute('aria-current', 'page')
    expect(screen.getByRole('link', { name: 'Объявления' })).not.toHaveAttribute('aria-current')
  })

  it('navigates to the new listing form from the header', async () => {
    const { router } = renderApp('/', 'ru', { user: TEST_USER })
    await userEvent.click(screen.getByRole('link', { name: 'Подать объявление' }))
    expect(router.state.location.pathname).toBe('/listings/new')
  })
})
