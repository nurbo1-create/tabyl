import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { kk } from '../src/i18n/kk'
import { ru } from '../src/i18n/ru'
import { renderApp, TEST_USER } from './renderApp'

describe('KK/RU interface', () => {
  it('uses Kazakh by default', () => {
    renderApp('/')
    expect(screen.getByRole('heading', { level: 1, name: kk['catalog.title'] })).toBeInTheDocument()
    expect(document.documentElement.lang).toBe('kk')
  })

  it('switches language without leaving the current page and remembers the choice', async () => {
    const { router } = renderApp('/my-listings', undefined, { user: TEST_USER })
    expect(screen.getByRole('heading', { level: 1, name: kk['myListings.title'] })).toBeInTheDocument()

    await userEvent.click(screen.getByRole('button', { name: 'Русский' }))

    expect(screen.getByRole('heading', { level: 1, name: ru['myListings.title'] })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Русский' })).toHaveAttribute('aria-pressed', 'true')
    expect(router.state.location.pathname).toBe('/my-listings')
    expect(document.documentElement.lang).toBe('ru')
    expect(window.localStorage.getItem('tabyl.locale')).toBe('ru')
  })

  it('restores the saved language on the next visit', () => {
    window.localStorage.setItem('tabyl.locale', 'ru')
    renderApp('/')
    expect(screen.getByRole('heading', { level: 1, name: ru['catalog.title'] })).toBeInTheDocument()
  })

  it('ignores an unknown saved language', () => {
    window.localStorage.setItem('tabyl.locale', 'en')
    renderApp('/')
    expect(screen.getByRole('heading', { level: 1, name: kk['catalog.title'] })).toBeInTheDocument()
  })

  it('has a translation for every key in both dictionaries', () => {
    expect(Object.keys(ru).sort()).toEqual(Object.keys(kk).sort())
    for (const value of [...Object.values(kk), ...Object.values(ru)]) {
      expect(value.trim()).not.toBe('')
    }
  })
})
