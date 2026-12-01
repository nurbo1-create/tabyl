import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import type { AuthApi } from '../src/api/auth'
import { ApiError } from '../src/api/errors'
import { DEMO_PASSWORD, DEMO_USER } from '../src/api/mockAuth'
import { safeReturnPath } from '../src/features/auth/returnPath'
import { renderApp, TEST_USER } from './renderApp'

function fakeAuth(overrides: Partial<AuthApi> = {}): AuthApi {
  return {
    me: vi.fn().mockResolvedValue(null),
    login: vi.fn().mockRejectedValue(new Error('login not stubbed')),
    register: vi.fn().mockRejectedValue(new Error('register not stubbed')),
    logout: vi.fn().mockResolvedValue(undefined),
    ...overrides,
  }
}

// The site header is the first banner; page headers inside <main> come later.
const header = () => screen.getAllByRole('banner')[0]!

describe('login (FE-02)', () => {
  it('sends anonymous visitors of a protected page to login and brings them back', async () => {
    const { router } = renderApp('/my-listings', 'ru')
    expect(router.state.location.pathname).toBe('/login')
    expect(screen.getByRole('status')).toHaveTextContent('Чтобы открыть эту страницу, сначала войдите.')

    await userEvent.type(screen.getByLabelText('Электронная почта'), DEMO_USER.email)
    await userEvent.type(screen.getByLabelText('Пароль'), DEMO_PASSWORD)
    await userEvent.click(screen.getByRole('button', { name: 'Войти' }))

    await waitFor(() => expect(router.state.location.pathname).toBe('/my-listings'))
    expect(within(header()).getByText(`Вы: ${DEMO_USER.display_name}`)).toBeInTheDocument()
    expect(within(header()).queryByRole('link', { name: 'Войти' })).not.toBeInTheDocument()
  })

  it('validates on the client before calling the API', async () => {
    const auth = fakeAuth()
    renderApp('/login', 'ru', { auth })
    await userEvent.click(screen.getByRole('button', { name: 'Войти' }))

    expect(auth.login).not.toHaveBeenCalled()
    const email = screen.getByLabelText('Электронная почта')
    expect(email).toHaveFocus()
    expect(email).toHaveAttribute('aria-invalid', 'true')
    expect(email).toHaveAccessibleDescription('Заполните это поле.')

    await userEvent.type(email, 'not-an-email')
    await userEvent.click(screen.getByRole('button', { name: 'Войти' }))
    expect(email).toHaveAccessibleDescription('Введите корректный адрес электронной почты.')
  })

  it.each([
    [new ApiError(401, 'Invalid email or password'), 'Неверная электронная почта или пароль.'],
    [new ApiError(429, 'Too many login attempts'), 'Слишком много попыток. Повторите немного позже.'],
    [new ApiError(0, null), 'Не удалось подключиться к серверу. Проверьте соединение и повторите.'],
    [new ApiError(500, 'Traceback (most recent call last)'), 'Не удалось выполнить запрос. Попробуйте ещё раз.'],
  ])('shows a friendly message for %s and clears the password', async (error, message) => {
    const auth = fakeAuth({ login: vi.fn().mockRejectedValue(error) })
    renderApp('/login', 'ru', { auth })

    await userEvent.type(screen.getByLabelText('Электронная почта'), 'user@example.com')
    await userEvent.type(screen.getByLabelText('Пароль'), 'wrong-password')
    await userEvent.click(screen.getByRole('button', { name: 'Войти' }))

    expect(await screen.findByRole('alert')).toHaveTextContent(message)
    expect(screen.queryByText(/Traceback/)).not.toBeInTheDocument()
    expect(screen.getByLabelText('Пароль')).toHaveValue('')
    expect(screen.getByLabelText('Электронная почта')).toHaveValue('user@example.com')
  })

  it('shows the demo account only in mock mode', () => {
    const { unmount } = renderApp('/login', 'ru', { isMock: false })
    expect(screen.queryByText(/демо-аккаунт/)).not.toBeInTheDocument()
    unmount()
  })

  it('asks /auth/me on start and shows who is signed in', async () => {
    const auth = fakeAuth({ me: vi.fn().mockResolvedValue({ ...TEST_USER, email: 'user@example.com' }) })
    renderApp('/', 'ru', { auth, user: undefined })
    expect(await within(header()).findByText(`Вы: ${TEST_USER.display_name}`)).toBeInTheDocument()
    expect(auth.me).toHaveBeenCalledTimes(1)
  })

  it('logs out on the server, then returns to the catalog as a guest', async () => {
    const auth = fakeAuth()
    const { router } = renderApp('/my-listings', 'ru', { auth, user: TEST_USER })
    await userEvent.click(within(header()).getByRole('button', { name: 'Выйти' }))

    expect(auth.logout).toHaveBeenCalledTimes(1)
    await waitFor(() => expect(router.state.location.pathname).toBe('/'))
    expect(within(header()).getByRole('link', { name: 'Войти' })).toBeInTheDocument()
  })

  it('stays signed in and says so when logout fails', async () => {
    const auth = fakeAuth({ logout: vi.fn().mockRejectedValue(new ApiError(0, null)) })
    renderApp('/', 'ru', { auth, user: TEST_USER })
    await userEvent.click(within(header()).getByRole('button', { name: 'Выйти' }))

    expect(await screen.findByRole('alert')).toHaveTextContent('Не удалось выйти.')
    expect(within(header()).getByRole('button', { name: 'Выйти' })).toBeEnabled()
  })
})

describe('registration (FE-02)', () => {
  const fill = async (name: string, email: string, password: string) => {
    if (name) await userEvent.type(screen.getByLabelText('Имя'), name)
    if (email) await userEvent.type(screen.getByLabelText('Электронная почта'), email)
    if (password) await userEvent.type(screen.getByLabelText('Пароль'), password)
    await userEvent.click(screen.getByRole('button', { name: 'Зарегистрироваться' }))
  }

  it('creates the account, signs in and opens the catalog', async () => {
    const { router } = renderApp('/register', 'ru')
    await fill('Test Student', 'new-user@example.com', 'long-enough-pass')

    await waitFor(() => expect(router.state.location.pathname).toBe('/'))
    expect(within(header()).getByText('Вы: Test Student')).toBeInTheDocument()
  })

  it('checks name and password length before sending', async () => {
    const auth = fakeAuth()
    renderApp('/register', 'ru', { auth })
    await fill('A', 'user@example.com', 'short')

    expect(auth.register).not.toHaveBeenCalled()
    expect(screen.getByLabelText('Имя')).toHaveAccessibleDescription(
      'Показывается в объявлениях. Имя должно содержать 2–50 символов.',
    )
    expect(screen.getByLabelText('Пароль')).toHaveAccessibleDescription(
      'Не меньше 8 символов. Пароль должен содержать 8–128 символов.',
    )
  })

  it('explains a duplicate email (409)', async () => {
    renderApp('/register', 'ru')
    await fill('Demo', DEMO_USER.email, 'long-enough-pass')
    expect(await screen.findByRole('alert')).toHaveTextContent('Эта почта уже зарегистрирована.')
  })

  it('sends the person to login when the account was created but sign-in failed', async () => {
    const auth = fakeAuth({
      register: vi.fn().mockResolvedValue(TEST_USER),
      login: vi.fn().mockRejectedValue(new ApiError(500, null)),
    })
    const { router } = renderApp('/register', 'ru', { auth })
    await fill('Test Student', 'user@example.com', 'long-enough-pass')
    await waitFor(() => expect(router.state.location.pathname).toBe('/login'))
  })
})

describe('safeReturnPath', () => {
  it.each([
    [{ from: '/my-listings?page=2' }, '/my-listings?page=2'],
    [{ from: 'https://evil.example' }, '/'],
    [{ from: '//evil.example' }, '/'],
    [{ from: '/\\evil.example' }, '/'],
    [{ from: '/login' }, '/'],
    [null, '/'],
    [{ from: 42 }, '/'],
  ])('%j → %s', (state, expected) => {
    expect(safeReturnPath(state)).toBe(expected)
  })
})
