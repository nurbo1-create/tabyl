import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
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
})
