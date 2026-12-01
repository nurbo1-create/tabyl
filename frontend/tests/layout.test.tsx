import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { waitFor } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { renderApp } from './renderApp'

describe('shared layout', () => {
  it('toggles the mobile menu and closes it after navigation', async () => {
    renderApp('/', 'ru')
    const menuButton = screen.getByRole('button', { name: 'Меню' })
    expect(menuButton).toHaveAttribute('aria-expanded', 'false')

    await userEvent.click(menuButton)
    expect(menuButton).toHaveAttribute('aria-expanded', 'true')

    await userEvent.click(screen.getByRole('link', { name: 'Мои объявления' }))
    expect(menuButton).toHaveAttribute('aria-expanded', 'false')
  })

  it('offers a skip link to the main content', () => {
    renderApp('/', 'ru')
    expect(screen.getByRole('link', { name: 'Перейти к содержимому' })).toHaveAttribute('href', '#main')
  })

  it('closes the mobile menu with Escape and returns focus to the menu button', async () => {
    renderApp('/', 'ru')
    const menuButton = screen.getByRole('button', { name: 'Меню' })
    await userEvent.click(menuButton)
    expect(menuButton).toHaveAttribute('aria-expanded', 'true')

    await userEvent.keyboard('{Escape}')
    expect(menuButton).toHaveAttribute('aria-expanded', 'false')
    expect(menuButton).toHaveFocus()
  })

  it('moves focus to the page content after navigation', async () => {
    renderApp('/', 'ru')
    expect(screen.getByRole('main')).not.toHaveFocus()
    await userEvent.click(screen.getByRole('link', { name: 'Войти' }))
    await waitFor(() => expect(screen.getByRole('main')).toHaveFocus())
  })

  it('names the browser tab after the page, in the chosen language', async () => {
    renderApp('/login', 'ru')
    expect(document.title).toBe('Вход · Tabyl')
    await userEvent.click(screen.getByRole('button', { name: 'Қазақша' }))
    expect(document.title).toBe('Кіру · Tabyl')
  })
})
